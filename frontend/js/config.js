// Docker deployment serves the frontend and API from one origin.
// Local frontend development continues to call the local backend on port 3000.
const isLocalDev = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
window.APP_CONFIG = {
  API_URL: isLocalDev ? 'http://localhost:3000' : location.origin,
};
