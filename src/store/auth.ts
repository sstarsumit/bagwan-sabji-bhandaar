import { useSyncExternalStore } from 'react';
import {
  apiLogin,
  apiRegister,
  apiMe,
  apiUpdateProfile,
  apiAddAddress,
  apiUpdateAddress,
  apiDeleteAddress,
  readToken,
  writeToken,
  type Address,
  type AddressInput,
  type User
} from '../lib/api';

export interface AuthState {
  user: User | null;
  ready: boolean;
}

let state: AuthState = { user: null, ready: false };
const listeners = new Set<() => void>();

function setState(next: AuthState) {
  state = next;
  listeners.forEach(fn => fn());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot() {
  return state;
}

export function useAuth() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Restores the session on first paint if a token is stored. */
let bootstrapped = false;
export async function bootstrapAuth() {
  if (bootstrapped) return;
  bootstrapped = true;

  if (!readToken()) {
    setState({ user: null, ready: true });
    return;
  }

  try {
    const user = await apiMe();
    setState({ user, ready: true });
  } catch {
    writeToken(null);
    setState({ user: null, ready: true });
  }
}

export async function login(email: string, password: string) {
  const { token, user } = await apiLogin({ email, password });
  writeToken(token);
  setState({ user, ready: true });
  return user;
}

/** Customer sign-in with mobile number and delivery address. */
export async function loginWithPhone(phone: string, address: string) {
  const { token, user } = await apiLogin({ phone, address });
  writeToken(token);
  setState({ user, ready: true });
  return user;
}

export async function register(input: { name: string; email: string; phone?: string; password: string }) {
  const { token, user } = await apiRegister(input);
  writeToken(token);
  setState({ user, ready: true });
  return user;
}

export function logout() {
  writeToken(null);
  setState({ user: null, ready: true });
}

export async function refreshUser() {
  if (!readToken()) return;
  try {
    const user = await apiMe();
    setState({ user, ready: true });
  } catch {
    logout();
  }
}

export async function updateProfile(patch: { name?: string; phone?: string }) {
  const user = await apiUpdateProfile(patch);
  setState({ user, ready: true });
  return user;
}

export async function addAddress(input: AddressInput) {
  const { user, addresses } = await apiAddAddress(input);
  setState({ user: user ?? state.user, ready: true });
  return addresses;
}

export async function updateAddress(id: string, input: Partial<AddressInput>) {
  const { user, addresses } = await apiUpdateAddress(id, input);
  setState({ user: user ?? state.user, ready: true });
  return addresses;
}

export async function deleteAddress(id: string) {
  const { user, addresses } = await apiDeleteAddress(id);
  setState({ user: user ?? state.user, ready: true });
  return addresses;
}

export function defaultAddress(user: User | null): Address | null {
  if (!user || user.addresses.length === 0) return null;
  return user.addresses.find(a => a.isDefault) ?? user.addresses[0];
}
