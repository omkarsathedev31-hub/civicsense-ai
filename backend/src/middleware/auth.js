import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../lib/prisma.js';
import { forbidden, unauthorised } from '../lib/errors.js';

export const signToken = (user) =>
  jwt.sign({ v: user.tokenVersion }, config.jwtSecret, { subject: user.id, expiresIn: config.jwtExpiresIn, algorithm: 'HS256' });

/** Verifies the token and reloads the user, so deactivation and role changes apply immediately. */
export async function authenticate(req, _res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorised();
  let claims;
  try {
    claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw unauthorised('Your session has expired. Please log in again.');
  }
  const user = await prisma.user.findUnique({ where: { id: claims.sub } });
  if (!user || !user.isActive || user.tokenVersion !== claims.v) {
    throw unauthorised('Your session is no longer valid. Please log in again.');
  }
  req.user = user;
  next();
}

export const allow = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden();
  next();
};
