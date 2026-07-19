const router  = require('express').Router();
const multer  = require('multer');
const { v4: uuidv4 } = require('uuid');
const axios   = require('axios');
const fs = require('fs');
const path = require('path');
const { ImageKit } = require('@imagekit/nodejs');

const Complaint = require('../models/Complaint');
const { authenticate } = require('../middleware/auth');
const logger = require('../utils/logger');
const { ok, fail } = require('../utils/response');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const isImageKitConfigured = () => {
  const pub = process.env.IMAGEKIT_PUBLIC_KEY;
  const priv = process.env.IMAGEKIT_PRIVATE_KEY;
  const url = process.env.IMAGEKIT_URL_ENDPOINT;
  if (!pub || !priv || !url) return false;
  if (pub.includes('your_') || priv.includes('your_') || url.includes('your_')) return false;
  return true;
};

const imagekit = isImageKitConfigured()
  ? new ImageKit({
      publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
      privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
      urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
    })
  : null;

const PRIORITY_MAP = {
  burning_waste: 3, illegal_dumping: 3,
  full_dustbin: 2, overflowing_bin: 2,
  missed_collection: 1, stray_animal_waste: 1, other: 1,
};

async function uploadToStorage(buffer, mimetype) {
  if (imagekit) {
    const filename = `${uuidv4()}.jpg`;
    const uploadRes = await imagekit.files.upload({
      file: buffer.toString('base64'),
      fileName: filename,
      folder: process.env.IMAGEKIT_FOLDER || '/swachhanet/complaints',
      useUniqueFileName: false,
      tags: ['complaint-image'],
    });
    return uploadRes.url;
  }

  const uploadsDir = path.resolve(__dirname, '../../uploads/complaints');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const filename = `${uuidv4()}.jpg`;
  const outPath = path.join(uploadsDir, filename);
  fs.writeFileSync(outPath, buffer);
  
  const apiURL = (process.env.API_URL || 'http://localhost:5000').replace(/\/+$/, '');
  return `${apiURL}/uploads/complaints/${filename}`;
}

async function reverseGeocode(lat, lng) {
  try {
    const res = await axios.get(
      `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${process.env.GMAPS_API_KEY}`
    );
    return res.data.results[0]?.formatted_address || '';
  } catch { return ''; }
}

// POST /complaints
router.post('/', authenticate, upload.single('image'), async (req, res, next) => {
  try {
    const { issue_type, lat, lng, description } = req.body;
    if (!issue_type || lat === undefined || lng === undefined) return fail(res, 400, 'issue_type, lat, lng required');
    if (Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) return fail(res, 400, 'lat/lng must be valid numbers');

    let imageUrl = null;
    if (req.file) imageUrl = await uploadToStorage(req.file.buffer, req.file.mimetype);

    const address  = await reverseGeocode(lat, lng);
    const priority = PRIORITY_MAP[issue_type] || 1;

    const complaint = await Complaint.create({
      userId:    req.user._id,
      wardId:    req.user.wardId,
      issueType: issue_type,
      priority,
      imageUrl,
      location:  { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
      address,
      description: description || '',
    });

    logger.info(`New complaint [${issue_type}] by ${req.user._id}`);
    return ok(res, { complaint }, 'Complaint submitted', 201);
  } catch (err) { next(err); }
});

// GET /complaints
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, issue_type, priority, start_date, end_date, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (req.user.role === 'citizen') filter.userId = req.user._id;
    else if (req.user.role === 'authority' && req.user.wardId) filter.wardId = req.user.wardId;

    if (status)     filter.status    = status;
    if (issue_type) filter.issueType = issue_type;
    if (priority)   filter.priority  = Number(priority);
    if (start_date || end_date) {
      filter.createdAt = {};
      if (start_date) filter.createdAt.$gte = new Date(start_date);
      if (end_date)   filter.createdAt.$lte = new Date(end_date);
    }

    const skip  = (page - 1) * limit;
    const [data, total] = await Promise.all([
      Complaint.find(filter)
        .populate('userId', 'name')
        .populate('wardId', 'name city')
        .sort({ priority: -1, createdAt: -1 })
        .skip(skip).limit(Number(limit)).lean(),
      Complaint.countDocuments(filter),
    ]);

    const payload = {
      data,
      meta: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / limit) },
    };
    return ok(res, payload, 'Complaints fetched');
  } catch (err) { next(err); }
});

// GET /complaints/:id
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('userId', 'name phone')
      .populate('wardId', 'name city')
      .populate('assignments.workerId', 'name phone')
      .lean();
    if (!complaint) return fail(res, 404, 'Complaint not found');
    return ok(res, complaint, 'Complaint fetched');
  } catch (err) { next(err); }
});

// PUT /complaints/:id/status
router.put('/:id/status', authenticate, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['pending','assigned','in_progress','resolved','rejected'].includes(status)) {
      return fail(res, 400, 'Invalid status');
    }

    const update = { status };
    if (status === 'resolved') {
      update.resolvedAt = new Date();
    }

    const complaint = await Complaint.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate('userId', 'name phone')
      .populate('wardId', 'name city')
      .populate('assignments.workerId', 'name phone');
    if (!complaint) return fail(res, 404, 'Complaint not found');

    logger.info(`Complaint ${req.params.id} status updated to ${status} by ${req.user._id}`);
    return ok(res, complaint, 'Status updated successfully');
  } catch (err) { next(err); }
});

// POST /complaints/:id/assign
router.post('/:id/assign', authenticate, async (req, res, next) => {
  try {
    const { workerId, notes } = req.body;
    if (!workerId) return fail(res, 400, 'workerId required');

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return fail(res, 404, 'Complaint not found');

    const Worker = require('../models/Worker');
    const worker = await Worker.findById(workerId);
    if (!worker) return fail(res, 404, 'Worker not found');

    complaint.assignments.push({
      workerId,
      assignedBy: req.user._id,
      status: 'assigned',
      notes: notes || '',
      assignedAt: new Date(),
    });
    complaint.status = 'assigned';
    await complaint.save();

    worker.status = 'busy';
    await worker.save();

    logger.info(`Worker ${workerId} assigned to complaint ${req.params.id} by ${req.user._id}`);
    return ok(res, complaint, 'Worker assigned successfully');
  } catch (err) { next(err); }
});

module.exports = router;
