import axios from 'axios';
import { protectCheckout, deduplicateReads } from './requestSafety';
import {installInventorySafety} from '../utils/inventorySubmission.mjs';

const client = axios.create({ baseURL: '/api', timeout: 30000 });
client.interceptors.request.use(config => {
  const token = localStorage.getItem('LITTORA_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
client.interceptors.response.use(response => response, error => {
  // Login failures belong to the login form. Session expiration is handled without
  // reloading the page. Temporary service failures never expire the session.
  if (error.response?.status === 401 && error.config?.url !== '/auth/login' && error.config?.headers?.Authorization === `Bearer ${localStorage.getItem('LITTORA_token')}`) {
    localStorage.removeItem('LITTORA_token');
    window.dispatchEvent(new Event('littora:session-expired'));
  }
  return Promise.reject(error);
});
protectCheckout(client, '/orders/checkout');
protectCheckout(client, '/orders/return-exchange');
protectCheckout(client, '/purchase-orders');
protectCheckout(client, /^\/orders\/\d+\/refund$/);
protectCheckout(client, /^\/settlements\/[^/]+\/settle$/);
protectCheckout(client, /^\/customers\/\d+\/repayment$/);
deduplicateReads(client, () => localStorage.getItem('LITTORA_token'));
installInventorySafety(client,()=>{try{return JSON.parse(atob(localStorage.getItem('LITTORA_token').split('.')[1])).id}catch{return 'anonymous'}});
export default client;
