import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';

@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const authorization = req.headers.authorization || '';
    if (!authorization.startsWith('Bearer ')) {
      throw new HttpException({ error: 'UNAUTHORIZED', message: 'Bạn cần đăng nhập để xem đơn hàng.' }, 401);
    }
    try {
      const parts = authorization.slice(7).split('.');
      if (parts.length !== 3) throw new Error('Invalid token');
      const [header, payload, signature] = parts;
      const meta = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
      if (meta.alg !== 'HS256') throw new Error('Unsupported algorithm');
      const expected = Buffer.from(createHmac('sha256', process.env.JWT_SECRET || 'nt548-local-development-secret').update(header + '.' + payload).digest('base64url'));
      const actual = Buffer.from(signature);
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error('Invalid signature');
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (!claims.sub || !claims.exp || claims.exp <= Math.floor(Date.now()/1000)) throw new Error('Expired token');
      req.auth = claims;
      return true;
    } catch {
      throw new HttpException({ error: 'INVALID_TOKEN', message: 'Access token không hợp lệ hoặc đã hết hạn.' }, 401);
    }
  }
}
