import { Router } from 'express';
import { userController } from '../controllers/userController';
import { authenticate, authorize } from '../middleware/authMiddleware';

const router = Router();

// All user routes require authentication
router.use(authenticate);

/**
 * @route   GET /api/users
 * @desc    Get all users
 * @access  Private (Admin, Auditor)
 */
router.get('/', authorize('admin', 'auditor'), (req, res, next) =>
  userController.getAllUsers(req, res, next)
);

/**
 * @route   GET /api/users/:id
 * @desc    Get user by ID
 * @access  Private (Admin, Auditor, or own profile)
 */
router.get('/:id', (req, res, next) => userController.getUserById(req, res, next));

/**
 * @route   PUT /api/users/:id
 * @desc    Update user
 * @access  Private (Admin or own profile)
 */
router.put('/:id', (req, res, next) => userController.updateUser(req, res, next));

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete user
 * @access  Private (Admin only)
 */
router.delete('/:id', authorize('admin'), (req, res, next) =>
  userController.deleteUser(req, res, next)
);

/**
 * @route   GET /api/users/:id/roles
 * @desc    Get user roles
 * @access  Private (Admin, Auditor, or own profile)
 */
router.get('/:id/roles', (req, res, next) => userController.getUserRoles(req, res, next));

/**
 * @route   POST /api/users/:id/roles
 * @desc    Assign role to user
 * @access  Private (Admin only)
 */
router.post('/:id/roles', authorize('admin'), (req, res, next) =>
  userController.assignRole(req, res, next)
);

/**
 * @route   DELETE /api/users/:id/roles/:roleId
 * @desc    Remove role from user
 * @access  Private (Admin only)
 */
router.delete('/:id/roles/:roleId', authorize('admin'), (req, res, next) =>
  userController.removeRole(req, res, next)
);

export default router;
