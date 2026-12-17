import http from './http-service';
import { UserInfo } from '../model/user-info-model';
import { RUUTER_ENDPOINTS } from '../constants';
import { getMultiDomainParams, getMultiDomainPath } from './multidomain-service';

class AuthenticationService {
  authSmaxUser(code: string): Promise<void> {
    return http.post(RUUTER_ENDPOINTS.AUTHENTICATE_SMAX_USER, { code, domain: getMultiDomainPath() });
  }

  customJwtUserinfo(): Promise<UserInfo> {
    return http.get(RUUTER_ENDPOINTS.CUSTOM_JWT_USERINFO, { params: getMultiDomainParams() });
  }

  async customJwtExtend(): Promise<{ jwtCookie: string }> {
    const response = await http.get(RUUTER_ENDPOINTS.CUSTOM_JWT_EXTEND, { params: getMultiDomainParams() });
    return { jwtCookie: `${response}` };
  }

  hasCookie(): boolean {
    const name = 'clientCustomJwtCookie';
    return document.cookie.split(';').some((c) => c.trim().startsWith(`${name}=`));
  }
}

export default new AuthenticationService();
