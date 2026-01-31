const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }

  async sendPasswordSetupEmail(email, token, userName) {
    const setupLink = `${process.env.FRONTEND_URL}/auth/set-password?token=${token}`;
    
    const mailOptions = {
      from: `"Document Management System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Set Your Password - Document Management System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Welcome to Document Management System</h2>
          <p>Hello ${userName},</p>
          <p>Your account has been created by an administrator. Please set your password by clicking the link below:</p>
          <p>
            <a href="${setupLink}" style="background-color: #4CAF50; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
              Set Password
            </a>
          </p>
          <p><strong>Token:</strong> ${token}</p>
          <p>This link will expire in 24 hours.</p>
          <p>If you didn't request this, please ignore this email.</p>
          <br>
          <p>Best regards,<br>Document Management System Team</p>
        </div>
      `
    };

    try {
      await this.transporter.sendMail(mailOptions);
      logger.info(`Password setup email sent to ${email}`);
    } catch (error) {
      logger.error(`Failed to send email to ${email}:`, error);
      throw new Error('Failed to send email');
    }
  }

  // NEW: Send password reset email
  async sendPasswordResetEmail(email, token, userName) {
    const resetLink = `${process.env.FRONTEND_URL}/auth/reset-password?token=${token}`;
    
    const mailOptions = {
      from: `"Document Management System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Password Reset Request - Document Management System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Password Reset Request</h2>
          <p>Hello ${userName},</p>
          <p>You have requested to reset your password. Click the link below to reset it:</p>
          <p>
            <a href="${resetLink}" style="background-color: #2196F3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
              Reset Password
            </a>
          </p>
          <p><strong>Reset Token:</strong> ${token}</p>
          <p>This link will expire in 1 hour.</p>
          <p>If you didn't request a password reset, please ignore this email or contact support if you're concerned.</p>
          <br>
          <p>Best regards,<br>Document Management System Team</p>
        </div>
      `
    };

    try {
      await this.transporter.sendMail(mailOptions);
      logger.info(`Password reset email sent to ${email}`);
    } catch (error) {
      logger.error(`Failed to send reset email to ${email}:`, error);
      throw new Error('Failed to send reset email');
    }
  }

  // NEW: Send password changed notification
  async sendPasswordChangedEmail(email, userName) {
    const mailOptions = {
      from: `"Document Management System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Password Changed - Document Management System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Password Changed Successfully</h2>
          <p>Hello ${userName},</p>
          <p>Your password has been successfully changed.</p>
          <p>If you did not make this change, please contact our support team immediately.</p>
          <br>
          <p>Best regards,<br>Document Management System Team</p>
        </div>
      `
    };

    try {
      await this.transporter.sendMail(mailOptions);
      logger.info(`Password changed notification sent to ${email}`);
    } catch (error) {
      logger.error(`Failed to send password changed email:`, error);
    }
  }
}

module.exports = new EmailService();