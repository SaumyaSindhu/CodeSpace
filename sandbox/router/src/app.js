import express from 'express';
import morgan from 'morgan';
import { createProxyMiddleware } from 'http-proxy-middleware';
import http from 'http';
import { refreshTTL } from './config/redis.js';

const app = express();
app.use(morgan('dev'));

app.get('/api/status/healthz', (req, res) => {
    res.status(200).json({ status: 'ok' });
})

app.get('/api/status/readyz', (req, res) => {
    res.status(200).json({ status: 'ready' });
})

const proxies = {};
const agentProxies = {};

function getProxy(sandboxId) {

    const target = `http://sandbox-service-${sandboxId}`; // Assuming each sandbox runs on a different port or subdomain
    
    if (!proxies[sandboxId]) {
        proxies[sandboxId] = createProxyMiddleware({
            target,
            changeOrigin: true,
            ws: false, // Enable WebSocket proxying
        });
    }
    return proxies[sandboxId];
}

function getAgentProxy(sandboxId) {
  const target = `http://sandbox-service-${sandboxId}:3000`; // Assuming each sandbox runs on a different port or subdomain

  if (!agentProxies[sandboxId]) {
    agentProxies[sandboxId] = createProxyMiddleware({
      target,
      changeOrigin: true,
      ws: false, // Enable WebSocket proxying
    });
  }
  return agentProxies[sandboxId];
}

app.use(async (req, res, next) => {
    const host = req.headers.host;
    const sandboxId = host.split('.')[0]; // Extract the sandbox ID from the subdomain

    await refreshTTL(sandboxId); // Refresh the time-to-live(TTL) for the sandbox key in Redis i.e., reset the expiration timer for the sandbox key in Redis to keep the sandbox active as long as there is activity.

    /**
     * pod1.preview.localhost
     * pod1.agent.localhost
     */
    if (host.split('.')[1] === 'agent') {
        return getAgentProxy(sandboxId)(req, res, next);
    } else if (host.split('.')[1] === 'preview') {
        return getProxy(sandboxId)(req, res, next);
    }

});


const server = http.createServer(app);

server.on('upgrade', (req, socket, head) => {
    const host = req.headers.host;
    const sandboxId = host.split('.')[0]; 
    const type = host.split('.')[1];

    console.log(`WS upgrade request: ${host}, sandboxId: ${sandboxId}, type: ${type}`);

    if (type === 'agent') {
        const proxy = getAgentProxy(sandboxId);
        proxy.upgrade(req, socket, head);
    } else if (type === 'preview') {
        const proxy = getProxy(sandboxId);
        proxy.upgrade(req, socket, head);
    } else {
        socket.destroy();
    }
});

export default server;
 
