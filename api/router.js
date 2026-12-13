'use strict';

const { handleVercelRequest } = require('../lib/vercel-runtime');

module.exports = (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const route = url.searchParams.get('__cargex_route');
  if (route !== null) {
    url.searchParams.delete('__cargex_route');
    req.url = `/api/${route.replace(/^\/+/, '')}${url.search}`;
  }
  return handleVercelRequest(req, res);
};
