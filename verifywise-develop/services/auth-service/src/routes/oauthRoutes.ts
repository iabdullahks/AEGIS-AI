import { Router } from 'express';
import { oauthController } from '../controllers/oauthController';

const router = Router();

/**
 * @route   GET /api/oauth/google
 * @desc    Get Google OAuth2 authorization URL
 * @access  Public
 */
router.get('/google', (req, res, next) => oauthController.getGoogleAuthUrl(req, res, next));

/**
 * @route   GET /api/oauth/google/callback
 * @desc    Handle Google OAuth2 callback
 * @access  Public
 */
router.get('/google/callback', (req, res, next) =>
  oauthController.handleGoogleCallback(req, res, next)
);

/**
 * @route   GET /api/oauth/microsoft
 * @desc    Get Microsoft OAuth2 authorization URL
 * @access  Public
 */
router.get('/microsoft', (req, res, next) => oauthController.getMicrosoftAuthUrl(req, res, next));

/**
 * @route   GET /api/oauth/microsoft/callback
 * @desc    Handle Microsoft OAuth2 callback
 * @access  Public
 */
router.get('/microsoft/callback', (req, res, next) =>
  oauthController.handleMicrosoftCallback(req, res, next)
);

export default router;
