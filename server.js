const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const clients = new Map();

app.use(express.static(path.join(__dirname, 'public')));

function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

function broadcast(data, excludeWs = null) {
    const message = JSON.stringify(data);
    wss.clients.forEach((client) => {
        if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

wss.on('connection', (ws) => {
    const clientId = generateId();
    clients.set(ws, { id: clientId, nickname: `旅人_${clientId.slice(0, 4)}` });
    
    ws.send(JSON.stringify({ type: 'init', data: { id: clientId, onlineCount: wss.clients.size } }));
    
    broadcast({ type: 'system', data: { message: `✨ 一位光之子加入了天空王国 ✨`, onlineCount: wss.clients.size } }, ws);
    broadcast({ type: 'onlineCount', data: { count: wss.clients.size } });
    
    ws.on('message', (rawMessage) => {
        try {
            const msg = JSON.parse(rawMessage);
            const client = clients.get(ws);
            
            switch (msg.type) {
                case 'chat':
                    broadcast({
                        type: 'chat',
                        data: {
                            id: client.id,
                            nickname: client.nickname,
                            text: msg.data.text,
                            timestamp: Date.now(),
                            emote: msg.data.emote || null
                        }
                    });
                    break;
                case 'action':
                    broadcast({
                        type: 'action',
                        data: {
                            id: client.id,
                            nickname: client.nickname,
                            action: msg.data.action
                        }
                    });
                    break;
                case 'setNickname':
                    client.nickname = msg.data.nickname;
                    broadcast({
                        type: 'system',
                        data: { message: `✨ ${client.nickname} 加入了聊天 ✨` }
                    });
                    break;
            }
        } catch (e) {}
    });
    
    ws.on('close', () => {
        clients.delete(ws);
        broadcast({ type: 'system', data: { message: `🌙 一位光之子离开了`, onlineCount: wss.clients.size } });
        broadcast({ type: 'onlineCount', data: { count: wss.clients.size } });
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
});