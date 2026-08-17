import { Patient } from './types';
export const initAuthListener = (callback: any, errorCallback?: any) => { callback(null, null); return () => {}; };
export const loginWithGoogle = async (): Promise<any> => { throw new Error('تم تعطيل تسجيل الدخول عبر جوجل.'); };
export const loginWithGoogleSimulated = async (): Promise<any> => { return { user: { uid: 'local_user', displayName: 'مستخدم محلي' }, accessToken: 'fake_token' }; };
export const logoutFromGoogle = async () => {};
export const syncPatientsToSheet = async (...args: any[]) => {};
export const fetchPatientsFromSheet = async (...args: any[]) => [];
export const syncPatientsToAppsScript = async (...args: any[]) => {};
export const fetchPatientsFromAppsScript = async (...args: any[]) => [];
