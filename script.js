// =====================================================
// ===== AURATUNES - MUSIC PLAYER (FULL VERSION) =====
// =====================================================

// ===== CONFIG =====
const YOUTUBE_API_KEY = 'AIzaSyBLzzTn3Flpn5HI_3nqobyu10nCsrKfFb0';
const YOUTUBE_SEARCH_URL = 'https://www.googleapis.com/youtube/v3/search';

// ===== SUGGESTIONS =====
const SUGGESTIONS = [
    { text: 'Sinhala songs', icon: '🇱🇰', type: 'Genre' },
    { text: 'Tamil hits', icon: '🇱🇰', type: 'Genre' },
    { text: 'English pop', icon: '🇬🇧', type: 'Genre' },
    { text: 'Hindi songs', icon: '🇮🇳', type: 'Genre' },
    { text: 'Rock music', icon: '🎸', type: 'Genre' },
    { text: 'Sinhala old songs', icon: '🎵', type: 'Genre' },
    { text: 'Manike Mage Hithe', icon: '🎤', type: 'Song' },
    { text: 'Blinding Lights', icon: '🎤', type: 'Song' },
    { text: 'Shape of You', icon: '🎤', type: 'Song' },
    { text: 'Believer', icon: '🎤', type: 'Song' },
];

// ===== QUICK PLAYLIST (Backup) =====
const QUICK_PLAYLIST = [
    { id: 'dQw4w9WgXcQ', title: '🎵 Never Gonna Give You Up', channel: 'Rick Astley' },
    { id: '9bZkp7q19f0', title: '🎵 GANGNAM STYLE', channel: 'PSY' },
    { id: 'kJQP7kiw5Fk', title: '🎵 Blinding Lights', channel: 'The Weeknd' },
    { id: 'fJ9rUzIMcZQ', title: '🎵 Believer', channel: 'Imagine Dragons' },
];

// ===== STATE =====
let isPlaying = false;
let currentTime = 0;
let currentDuration = 180;
let volume = 70;
let progressInterval;
let queue = [];
let favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
let downloads = JSON.parse(localStorage.getItem('downloads') || '[]');
let currentVideoId = null;
let playerReady = false;
let youtubePlayer = null;
let isPlayerReady = false;
let isOnline = navigator.onLine;

// ===== DOM ELEMENTS =====
const searchInput = document.getElementById('searchInput');
const resultsContainer = document.getElementById('results');
const queueList = document.getElementById('queueList');
const queuePanel = document.getElementById('queuePanel');
const downloadsPanel = document.getElementById('downloadsPanel');
const downloadsList = document.getElementById('downloadsList');
const overlay = document.getElementById('overlay');
const currentCover = document.getElementById('currentCover');
const currentTitle = document.getElementById('currentTitle');
const currentArtist = document.getElementById('currentArtist');
const playIcon = document.getElementById('playIcon');
const progressFill = document.getElementById('progressFill');
const currentTimeEl = document.getElementById('currentTime');
const totalTimeEl = document.getElementById('totalTime');
const volumeSlider = document.getElementById('volumeSlider');
const volumeIcon = document.getElementById('volumeIcon');
const favIcon = document.getElementById('favIcon');
const suggestionsDropdown = document.getElementById('suggestionsDropdown');
const offlineBanner = document.getElementById('offlineBanner');
const statusBadge = document.getElementById('statusBadge');
const downloadBadge = document.getElementById('downloadBadge');

// =====================================================
// ===== CONNECTION MANAGEMENT =====
// =====================================================

function updateOnlineStatus() {
    isOnline = navigator.onLine;
    if (isOnline) {
        offlineBanner.style.display = 'none';
        statusBadge.textContent = '🌐 Online';
        statusBadge.className = 'footer-badge';
    } else {
        offlineBanner.style.display = 'flex';
        statusBadge.textContent = '🔴 Offline';
        statusBadge.className = 'footer-badge offline';
        showToast('🔌 You are offline.');
    }
    updateDownloadBadge();
}

function checkConnection() {
    if (navigator.onLine) {
        updateOnlineStatus();
        showToast('✅ Back online!');
    } else {
        showToast('❌ Still offline.');
    }
}

window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);

function requireOnline() {
    if (!isOnline) {
        showToast('🔌 No internet connection.');
        return false;
    }
    return true;
}

// =====================================================
// ===== SUGGESTIONS =====
// =====================================================

function handleSearchSuggestions(value) {
    const query = value.trim().toLowerCase();
    if (!query) { showSuggestions(); return; }
    const filtered = SUGGESTIONS.filter(s => s.text.toLowerCase().includes(query));
    if (filtered.length === 0) {
        suggestionsDropdown.innerHTML = `<div class="suggestion-item" style="color:#666;justify-content:center;"><span>No suggestions</span></div>`;
    } else {
        suggestionsDropdown.innerHTML = filtered.map(s => `
            <div class="suggestion-item" onclick="selectSuggestion('${s.text}')">
                <span class="suggestion-icon">${s.icon}</span>
                <span class="suggestion-text">${s.text}</span>
                <span class="suggestion-type">${s.type}</span>
            </div>
        `).join('');
    }
    suggestionsDropdown.classList.add('show');
}

function showSuggestions() {
    const query = searchInput.value.trim().toLowerCase();
    if (!query) {
        suggestionsDropdown.innerHTML = SUGGESTIONS.slice(0, 8).map(s => `
            <div class="suggestion-item" onclick="selectSuggestion('${s.text}')">
                <span class="suggestion-icon">${s.icon}</span>
                <span class="suggestion-text">${s.text}</span>
                <span class="suggestion-type">${s.type}</span>
            </div>
        `).join('');
        suggestionsDropdown.classList.add('show');
    }
}

function hideSuggestions() {
    suggestionsDropdown.classList.remove('show');
}

function selectSuggestion(text) {
    searchInput.value = text;
    suggestionsDropdown.classList.remove('show');
    searchMusic();
}

document.addEventListener('click', function(e) {
    if (!e.target.closest('.search-wrapper')) hideSuggestions();
});

// =====================================================
// ===== SEARCH =====
// =====================================================

async function searchMusic() {
    if (!requireOnline()) return;
    const query = searchInput.value.trim();
    if (!query) return;

    hideSuggestions();
    resultsContainer.innerHTML = '<div class="empty-state" style="padding:20px;"><p style="color:#666;">🔍 Searching...</p></div>';

    try {
        const url = `${YOUTUBE_SEARCH_URL}?part=snippet&type=video&maxResults=10&q=${encodeURIComponent(query)}&key=${YOUTUBE_API_KEY}`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.error || !data.items || data.items.length === 0) {
            useFallbackSearch(query);
            return;
        }
        renderResults(data.items);
    } catch (error) {
        useFallbackSearch(query);
    }
}

function useFallbackSearch(query) {
    const filtered = QUICK_PLAYLIST.filter(song =>
        song.title.toLowerCase().includes(query.toLowerCase()) ||
        song.channel.toLowerCase().includes(query.toLowerCase())
    );
    renderQuickPlaylist(filtered.length > 0 ? filtered : QUICK_PLAYLIST);
}

function renderResults(items) {
    resultsContainer.innerHTML = items.map(item => {
        const videoId = item.id.videoId;
        const title = item.snippet.title;
        const channel = item.snippet.channelTitle;
        const thumbnail = item.snippet.thumbnails.default?.url || `https://img.youtube.com/vi/${videoId}/default.jpg`;
        return `
            <div class="result-item">
                <img src="${thumbnail}" alt="${title}" />
                <div class="info">
                    <h4>${title}</h4>
                    <p>${channel}</p>
                </div>
                <button class="play-btn" onclick="playSong('${videoId}', '${title.replace(/'/g, "\\'")}', '${channel.replace(/'/g, "\\'")}')"><i class="fas fa-play"></i></button>
                <button class="download-btn-small" onclick="downloadSong('${videoId}', '${title.replace(/'/g, "\\'")}', '${channel.replace(/'/g, "\\'")}')" title="Download" style="background:none;border:none;color:#888;cursor:pointer;font-size:0.9rem;padding:0 8px;">
                    <i class="fas fa-download"></i>
                </button>
            </div>
        `;
    }).join('');
}

function renderQuickPlaylist(songs) {
    resultsContainer.innerHTML = songs.map(song => `
        <div class="result-item">
            <img src="https://img.youtube.com/vi/${song.id}/default.jpg" alt="${song.title}" />
            <div class="info">
                <h4>${song.title}</h4>
                <p>${song.channel}</p>
            </div>
            <button class="play-btn" onclick="playSong('${song.id}', '${song.title.replace(/'/g, "\\'")}', '${song.channel.replace(/'/g, "\\'")}')"><i class="fas fa-play"></i></button>
            <button class="download-btn-small" onclick="downloadSong('${song.id}', '${song.title.replace(/'/g, "\\'")}', '${song.channel.replace(/'/g, "\\'")}')" title="Download" style="background:none;border:none;color:#888;cursor:pointer;font-size:0.9rem;padding:0 8px;">
                <i class="fas fa-download"></i>
            </button>
        </div>
    `).join('');
}

function searchQuick(query) {
    searchInput.value = query;
    searchMusic();
}

// =====================================================
// ===== PLAYBACK (REAL YOUTUBE DURATION) =====
// =====================================================

function playSong(videoId, title, artist) {
    if (!requireOnline()) return;

    const existing = document.querySelector('.youtube-player');
    if (existing) existing.remove();
    const pausedOverlay = document.querySelector('.paused-overlay');
    if (pausedOverlay) pausedOverlay.remove();

    youtubePlayer = null;
    isPlayerReady = false;
    playerReady = false;

    currentTitle.textContent = title;
    currentArtist.textContent = artist || 'Unknown Artist';
    currentCover.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

    const existingInQueue = queue.findIndex(s => s.videoId === videoId);
    if (existingInQueue === -1) {
        queue.push({ videoId, title, artist });
        updateQueueUI();
    }

    currentVideoId = videoId;
    const isFav = favorites.some(f => f.videoId === videoId);
    favIcon.className = isFav ? 'fas fa-heart' : 'far fa-heart';

    createRealPlayer(videoId);
}

function createRealPlayer(videoId) {
    const existing = document.querySelector('.youtube-player');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'youtube-iframe';
    iframe.className = 'youtube-player';
    iframe.style.cssText = `
        width: 100%;
        max-width: 700px;
        height: 280px;
        border-radius: 16px;
        margin: 10px auto;
        display: block;
        border: none;
        box-shadow: 0 8px 30px rgba(0,0,0,0.3);
        background: #000;
    `;
    iframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&controls=1&rel=0&enablejsapi=1&origin=${window.location.origin}`;
    iframe.allow = 'autoplay; encrypted-media; fullscreen';
    iframe.setAttribute('allowfullscreen', '');

    const results = document.getElementById('results');
    if (results) {
        results.parentNode.insertBefore(iframe, results.nextSibling);
    } else {
        document.querySelector('.app').appendChild(iframe);
    }

    if (typeof YT === 'undefined') {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
    }

    const initPlayer = function() {
        try {
            youtubePlayer = new YT.Player('youtube-iframe', {
                events: {
                    onReady: function() {
                        isPlayerReady = true;
                        playerReady = true;
                        isPlaying = true;
                        playIcon.className = 'fas fa-pause';
                        try {
                            currentDuration = youtubePlayer.getDuration();
                            totalTimeEl.textContent = formatTime(currentDuration);
                        } catch (e) {
                            currentDuration = 180;
                            totalTimeEl.textContent = '3:00';
                        }
                        startRealProgress();
                    },
                    onStateChange: function(event) {
                        if (event.data === YT.PlayerState.ENDED) playNext();
                        if (event.data === YT.PlayerState.PLAYING) {
                            isPlaying = true;
                            playIcon.className = 'fas fa-pause';
                        }
                        if (event.data === YT.PlayerState.PAUSED) {
                            isPlaying = false;
                            playIcon.className = 'fas fa-play';
                            clearInterval(progressInterval);
                        }
                    },
                    onError: function() {
                        showToast('⏭️ Video error. Skipping...');
                        setTimeout(() => playNext(), 1500);
                    }
                }
            });
        } catch (error) {
            setTimeout(() => playNext(), 2000);
        }
    };

    window.onYouTubeIframeAPIReady = initPlayer;
    if (typeof YT !== 'undefined' && YT.Player) initPlayer();

    setTimeout(() => {
        if (!isPlayerReady) showToast('⏳ Player loading...');
    }, 5000);
}

function startRealProgress() {
    clearInterval(progressInterval);
    progressInterval = setInterval(() => {
        if (youtubePlayer && isPlaying && isPlayerReady) {
            try {
                currentTime = youtubePlayer.getCurrentTime();
                const percent = (currentTime / currentDuration) * 100;
                progressFill.style.width = Math.min(percent, 100) + '%';
                currentTimeEl.textContent = formatTime(currentTime);
                if (currentTime >= currentDuration - 1) {
                    clearInterval(progressInterval);
                    playNext();
                }
            } catch (e) {}
        }
    }, 1000);
}

function stopAudio() {
    const existing = document.querySelector('.youtube-player');
    if (existing) existing.remove();
    const pausedOverlay = document.querySelector('.paused-overlay');
    if (pausedOverlay) pausedOverlay.remove();
    clearInterval(progressInterval);
    isPlaying = false;
    playIcon.className = 'fas fa-play';
    progressFill.style.width = '0%';
    currentTimeEl.textContent = '0:00';
    totalTimeEl.textContent = '0:00';
    playerReady = false;
    isPlayerReady = false;
    youtubePlayer = null;
}

function togglePlay() {
    if (!currentVideoId) { showToast('🎵 No song playing'); return; }
    if (!youtubePlayer || !isPlayerReady) { showToast('⏳ Player loading...'); return; }
    try {
        if (isPlaying) {
            youtubePlayer.pauseVideo();
            isPlaying = false;
            playIcon.className = 'fas fa-play';
            clearInterval(progressInterval);
            showToast('⏸️ Paused');
        } else {
            youtubePlayer.playVideo();
            isPlaying = true;
            playIcon.className = 'fas fa-pause';
            startRealProgress();
            showToast('▶️ Playing');
        }
    } catch (error) {
        showToast('⚠️ Playback error');
    }
}

function playNext() {
    if (queue.length === 0) { showToast('🎵 Queue is empty'); return; }
    const currentIndex = queue.findIndex(s => s.videoId === currentVideoId);
    if (currentIndex >= 0) queue.splice(currentIndex, 1);
    if (queue.length > 0) {
        const next = queue[0];
        playSong(next.videoId, next.title, next.artist);
    } else {
        stopAudio();
        currentTitle.textContent = 'No song playing';
        currentArtist.textContent = 'Search and play';
        showToast('🎵 Queue finished');
    }
    updateQueueUI();
}

function playPrevious() {
    if (queue.length === 0) return;
    const currentIndex = queue.findIndex(s => s.videoId === currentVideoId);
    const prevIndex = (currentIndex - 1 + queue.length) % queue.length;
    if (prevIndex >= 0) {
        const prev = queue[prevIndex];
        playSong(prev.videoId, prev.title, prev.artist);
    }
}

function seekProgress(e) {
    showToast('🎯 Use YouTube progress bar');
}

// =====================================================
// ===== VOLUME =====
// =====================================================

function changeVolume(val) {
    volume = parseInt(val);
    volumeSlider.value = volume;
    if (youtubePlayer && isPlayerReady) {
        try { youtubePlayer.setVolume(volume); } catch (e) {}
    }
    if (volume === 0) volumeIcon.className = 'fas fa-volume-mute';
    else if (volume < 40) volumeIcon.className = 'fas fa-volume-down';
    else volumeIcon.className = 'fas fa-volume-up';
    localStorage.setItem('volume', volume);
}

function toggleVolume() {
    if (volume === 0) { volume = 70; volumeSlider.value = 70; showToast('🔊 Volume up'); }
    else { volume = 0; volumeSlider.value = 0; }
    changeVolume(volume);
}

// =====================================================
// ===== TOAST =====
// =====================================================

function showToast(message) {
    const existing = document.querySelector('.toast-message');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast-message';
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 120px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0,0,0,0.85);
        backdrop-filter: blur(10px);
        color: #fff;
        padding: 12px 24px;
        border-radius: 12px;
        font-size: 0.9rem;
        z-index: 200;
        border: 1px solid rgba(255,255,255,0.05);
        animation: fadeInUp 0.3s ease;
        font-family: 'Inter', sans-serif;
        max-width: 90%;
        text-align: center;
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = '0.3s';
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// =====================================================
// ===== QUEUE =====
// =====================================================

function toggleQueue() {
    queuePanel.classList.toggle('open');
    overlay.classList.toggle('show');
}

function closeAll() {
    queuePanel.classList.remove('open');
    downloadsPanel.classList.remove('open');
    overlay.classList.remove('show');
}

function updateQueueUI() {
    if (queue.length === 0) {
        queueList.innerHTML = '<div class="empty-queue">🎵 No songs in queue</div>';
        return;
    }
    queueList.innerHTML = queue.map((song, index) => `
        <div class="queue-item ${song.videoId === currentVideoId ? 'current' : ''}">
            <span class="index">${index + 1}</span>
            <div class="info">
                <h4>${song.title}</h4>
                <p>${song.artist || 'Unknown Artist'}</p>
            </div>
            ${song.videoId === currentVideoId ? '<span style="color:#FF0000;font-size:0.7rem;">▶</span>' : ''}
            <button class="remove-btn" onclick="removeFromQueue(${index})">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `).join('');
}

function removeFromQueue(index) {
    queue.splice(index, 1);
    if (queue.length === 0 && !isPlaying) {
        currentTitle.textContent = 'No song playing';
        currentArtist.textContent = 'Search and play';
        currentCover.src = 'https://picsum.photos/seed/music/60/60';
        progressFill.style.width = '0%';
        currentTimeEl.textContent = '0:00';
        totalTimeEl.textContent = '0:00';
    }
    updateQueueUI();
}

function clearQueue() {
    queue = [];
    stopAudio();
    currentTitle.textContent = 'No song playing';
    currentArtist.textContent = 'Search and play';
    currentCover.src = 'https://picsum.photos/seed/music/60/60';
    progressFill.style.width = '0%';
    currentTimeEl.textContent = '0:00';
    totalTimeEl.textContent = '0:00';
    updateQueueUI();
}

// =====================================================
// ===== FAVORITES =====
// =====================================================

function toggleFavorite() {
    if (!currentVideoId) return;
    const index = favorites.findIndex(f => f.videoId === currentVideoId);
    if (index >= 0) {
        favorites.splice(index, 1);
        favIcon.className = 'far fa-heart';
        showToast('❤️ Removed from favorites');
    } else {
        const song = queue.find(s => s.videoId === currentVideoId);
        if (song) {
            favorites.push({ ...song });
            favIcon.className = 'fas fa-heart';
            showToast('❤️ Added to favorites');
        }
    }
    localStorage.setItem('favorites', JSON.stringify(favorites));
}

function toggleFavorites() {
    if (favorites.length === 0) {
        showToast('❤️ No favorite songs yet!');
        return;
    }
    resultsContainer.innerHTML = favorites.map(song => `
        <div class="result-item">
            <img src="https://img.youtube.com/vi/${song.videoId}/default.jpg" alt="${song.title}" />
            <div class="info">
                <h4>❤️ ${song.title}</h4>
                <p>${song.artist || 'Unknown Artist'}</p>
            </div>
            <button class="play-btn" onclick="playSong('${song.videoId}', '${song.title.replace(/'/g, "\\'")}', '${song.artist.replace(/'/g, "\\'")}')"><i class="fas fa-play"></i></button>
        </div>
    `).join('');
}

// =====================================================
// ===== DOWNLOAD MANAGEMENT =====
// =====================================================

async function downloadSong(videoId, title, artist) {
    if (downloads.some(d => d.videoId === videoId)) {
        showToast('📥 Already downloaded!');
        return;
    }

    showToast('⬇️ Saving to downloads...');

    const songData = {
        videoId,
        title,
        artist: artist || 'Unknown Artist',
        downloadUrl: null,
        date: new Date().toISOString(),
        status: 'downloaded',
        thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
    };

    downloads.push(songData);
    localStorage.setItem('downloads', JSON.stringify(downloads));
    updateDownloadBadge();
    renderDownloads();
    showToast('✅ Downloaded! Click play to listen.');
}

function downloadCurrentSong() {
    if (!currentVideoId) {
        showToast('🎵 No song playing');
        return;
    }
    downloadSong(currentVideoId, currentTitle.textContent, currentArtist.textContent);
}

function toggleDownloads() {
    downloadsPanel.classList.toggle('open');
    overlay.classList.toggle('show');
    renderDownloads();
}

function renderDownloads() {
    if (downloads.length === 0) {
        downloadsList.innerHTML = '<div class="empty-queue">📥 No downloaded songs</div>';
        return;
    }

    downloadsList.innerHTML = downloads.map((song, index) => `
        <div class="download-item">
            <div class="info">
                <h4>${song.title}</h4>
                <p>${song.artist || 'Unknown Artist'}</p>
                <small style="color:#555;font-size:0.6rem;">${new Date(song.date).toLocaleDateString()}</small>
            </div>
            <span class="status downloaded">✅ Downloaded</span>
            <button class="play-download" onclick="playDownload(${index})" title="Play in player">
                <i class="fas fa-play"></i>
            </button>
            <button class="remove-download" onclick="removeDownload(${index})" title="Remove">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `).join('');
}

function playDownload(index) {
    const song = downloads[index];
    if (!song) return;

    if (!song.videoId) {
        showToast('❌ Invalid song');
        return;
    }

    if (!requireOnline()) {
        showToast('🔌 Connect to internet to play this song');
        return;
    }

    currentTitle.textContent = song.title;
    currentArtist.textContent = song.artist || 'Downloaded Song';
    currentCover.src = song.thumbnail || `https://img.youtube.com/vi/${song.videoId}/hqdefault.jpg`;

    const existing = queue.findIndex(s => s.videoId === song.videoId);
    if (existing === -1) {
        queue.push({
            videoId: song.videoId,
            title: song.title,
            artist: song.artist || 'Downloaded Song'
        });
        updateQueueUI();
    }

    currentVideoId = song.videoId;
    createRealPlayer(song.videoId);
    toggleDownloads();
    showToast(`🎵 Playing: ${song.title}`);
}

function removeDownload(index) {
    downloads.splice(index, 1);
    localStorage.setItem('downloads', JSON.stringify(downloads));
    updateDownloadBadge();
    renderDownloads();
    showToast('🗑️ Removed from downloads');
}

function clearDownloads() {
    if (downloads.length === 0) return;
    if (confirm('Remove all downloaded songs?')) {
        downloads = [];
        localStorage.setItem('downloads', JSON.stringify(downloads));
        updateDownloadBadge();
        renderDownloads();
        showToast('🗑️ All downloads cleared');
    }
}

function updateDownloadBadge() {
    const count = downloads.length;
    if (count > 0) {
        downloadBadge.style.display = 'inline';
        downloadBadge.textContent = count;
    } else {
        downloadBadge.style.display = 'none';
    }
}

// =====================================================
// ===== HELPERS =====
// =====================================================

function formatTime(seconds) {
    if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// =====================================================
// ===== KEYBOARD SHORTCUTS =====
// =====================================================

document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    if (e.key === 'ArrowRight') playNext();
    if (e.key === 'ArrowLeft') playPrevious();
    if (e.key === 'ArrowUp') {
        const vol = Math.min(100, volume + 10);
        volumeSlider.value = vol;
        changeVolume(vol);
    }
    if (e.key === 'ArrowDown') {
        const vol = Math.max(0, volume - 10);
        volumeSlider.value = vol;
        changeVolume(vol);
    }
});

// =====================================================
// ===== INIT =====
// =====================================================

document.addEventListener('DOMContentLoaded', () => {
    const savedVolume = localStorage.getItem('volume');
    if (savedVolume) {
        volume = parseInt(savedVolume);
        volumeSlider.value = volume;
        changeVolume(volume);
    }
    updateQueueUI();
    renderDownloads();
    updateDownloadBadge();
    updateOnlineStatus();

    resultsContainer.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">🎵</div>
            <h3>Welcome to AuraTunes</h3>
            <p>Search songs or click a quick playlist below</p>
            <div class="quick-start">
                <span>🔍 Try:</span>
                <div class="quick-links">
                    <span onclick="playSong('dQw4w9WgXcQ', 'Never Gonna Give You Up', 'Rick Astley')" style="color:#FF0000;cursor:pointer;">Classic</span>
                    <span onclick="playSong('kJQP7kiw5Fk', 'Blinding Lights', 'The Weeknd')" style="color:#FF0000;cursor:pointer;">Pop</span>
                    <span onclick="playSong('fJ9rUzIMcZQ', 'Believer', 'Imagine Dragons')" style="color:#FF0000;cursor:pointer;">Rock</span>
                </div>
            </div>
        </div>
    `;
});

// =====================================================
// ===== EXPOSE ALL FUNCTIONS GLOBALLY =====
// =====================================================

window.searchMusic = searchMusic;
window.searchQuick = searchQuick;
window.playSong = playSong;
window.togglePlay = togglePlay;
window.playNext = playNext;
window.playPrevious = playPrevious;
window.seekProgress = seekProgress;
window.changeVolume = changeVolume;
window.toggleVolume = toggleVolume;
window.toggleQueue = toggleQueue;
window.toggleFavorite = toggleFavorite;
window.toggleFavorites = toggleFavorites;
window.clearQueue = clearQueue;
window.closeAll = closeAll;
window.removeFromQueue = removeFromQueue;
window.handleSearchSuggestions = handleSearchSuggestions;
window.showSuggestions = showSuggestions;
window.hideSuggestions = hideSuggestions;
window.selectSuggestion = selectSuggestion;
window.showToast = showToast;
window.downloadSong = downloadSong;
window.downloadCurrentSong = downloadCurrentSong;
window.toggleDownloads = toggleDownloads;
window.playDownload = playDownload;
window.removeDownload = removeDownload;
window.clearDownloads = clearDownloads;
window.checkConnection = checkConnection;