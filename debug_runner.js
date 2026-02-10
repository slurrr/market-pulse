const fs = require('fs');
const path = require('path');
const { WebSocket } = require('ws');

// MOCK BROWSER ENV
global.window = {};
global.document = {
    getElementById: (id) => {
        return {
            innerText: '',
            style: {},
            className: '',
            appendChild: () => {},
            prepend: () => {},
            remove: () => {},
            lastElementChild: { remove: () => {} },
            children: []
        };
    },
    createElement: (tag) => {
        return {
            className: '',
            style: {},
            innerHTML: '',
            appendChild: () => {}
        };
    }
};
global.WebSocket = WebSocket;
global.Date = Date;
global.console = console;

// MOCK FETCH (Though we removed it, good to have just in case)
global.fetch = async (url) => {
    console.log('[MockFetch]', url);
    return {
        json: async () => []
    };
};

// LOAD SCRIPT
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

console.log('--- STARTING SIMULATION ---');

try {
    eval(scriptContent);
    console.log('--- SCRIPT LOADED SUCCESSFULLY ---');
} catch (e) {
    console.error('--- RUNTIME ERROR ---');
    console.error(e);
}

// Keep alive for a bit to see WS events
setTimeout(() => {
    console.log('--- ENDING SIMULATION ---');
    process.exit(0);
}, 5000);
