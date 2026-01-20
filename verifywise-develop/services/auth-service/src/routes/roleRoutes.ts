import { Router } from 'express';
import { roleController } from '../controllers/roleController';
import { authenticate, authorize } from '../middleware/authMiddleware';

const router = Router();

// All role routes require authentication
router.use(authenticate);

/**
 * @route   GET /api/roles
 * @desc    Get all roles
 * @access  Private
 */
router.get('/', (req, res, next) => roleController.getAllRoles(req, res, next));

/**
 * @route   GET /api/roles/:id
 * @desc    Get role by ID
 * @access  Private
 */
router.get('/:id', (req, res, next) => roleController.getRoleById(req, res, next));

/**
 * @route   POST /api/roles
 * @desc    Create role
 * @access  Private (Admin only)
 */
router.post('/', authorize('admin'), (req, res, next) => roleController.createRole(req, res, next));

/**
 * @route   PUT /api/roles/:id
 * @desc    Update role
 * @access  Private (Admin only)
 */
router.put('/:id', authorize('admin'), (req, res, next) => roleController.updateRole(req, res, next));

/**
 * @route   DELETE /api/roles/:id
 * @desc    Delete role
 * @access  Private (Admin only)
 */
router.delete('/:id', authorize('admin'), (req, res, next) =>
  roleController.deleteRole(req, res, next)
);

export default router;
