import { game } from '../core/state';
export const myId = () => game.P && game.P.id;
export const roleOf = (_id?: any) => 'islander';
export const ROLE_NAME: Record<string, string> = { islander: 'Wanderer', mayor: 'Wanderer', admin: 'Wanderer' };
export const isAdminMe = () => false;
