const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));
app.use('/audio', express.static(path.join(__dirname, 'audio')));
app.use('/data', express.static(path.join(__dirname, 'data')));

// Application state
let currentState = {
    currentSlide: 0,
    isPlaying: false,
    currentAudio: null,
    isBackgroundMusicPlaying: false
};

// Load contest data
function loadContestData() {
    try {
        const dataPath = path.join(__dirname, 'data', 'contests.json');
        if (fs.existsSync(dataPath)) {
            const data = fs.readFileSync(dataPath, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error loading contest data:', error.message);
    }
    return { contest1: [], contest2: [] };
}

// Main route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Presentation screen route
app.get('/presentation', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'presentation.html'));
});

// Control panel route
app.get('/control', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'control.html'));
});

// API endpoint to get contest data
app.get('/api/contests', (req, res) => {
    res.json(loadContestData());
});

io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Send current state to new client
    socket.emit('state-update', currentState);

    // Handle slide navigation from control panel
    socket.on('next-slide', () => {
        currentState.currentSlide++;
        io.emit('slide-changed', currentState.currentSlide);
        console.log('Next slide:', currentState.currentSlide);
    });

    socket.on('prev-slide', () => {
        currentState.currentSlide = Math.max(0, currentState.currentSlide - 1);
        io.emit('slide-changed', currentState.currentSlide);
        console.log('Previous slide:', currentState.currentSlide);
    });

    socket.on('go-to-slide', (slideIndex) => {
        currentState.currentSlide = slideIndex;
        io.emit('slide-changed', currentState.currentSlide);
        console.log('Go to slide:', currentState.currentSlide);
    });

    // Handle audio control
    socket.on('play-audio', (audioData) => {
        currentState.isPlaying = true;
        currentState.currentAudio = audioData;
        currentState.isBackgroundMusicPlaying = false;
        io.emit('audio-play', audioData);
        console.log('Play audio:', audioData);
    });

    socket.on('stop-audio', () => {
        currentState.isPlaying = false;
        currentState.currentAudio = null;
        io.emit('audio-stop');
        console.log('Stop audio');
    });

    socket.on('toggle-background-music', () => {
        currentState.isBackgroundMusicPlaying = !currentState.isBackgroundMusicPlaying;
        currentState.isPlaying = !currentState.isBackgroundMusicPlaying;
        io.emit('background-music-toggle', currentState.isBackgroundMusicPlaying);
        console.log('Background music toggle:', currentState.isBackgroundMusicPlaying);
    });

    socket.on('request-state', () => {
        socket.emit('state-update', currentState);
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Presentation: http://localhost:${PORT}/presentation`);
    console.log(`Control Panel: http://localhost:${PORT}/control`);
});
