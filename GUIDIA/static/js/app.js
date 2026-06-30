// GUIDIA JS client implementation with registration support
const socket = io();

// State management
let currentUser = null; // { id, nama, email, role }
let currentRole = null; // 'lowvision' or 'volunteer'
let activeRequestId = null;
let activeRequestObj = null;
let localStream = null;
let peerConnection = null;
let ttsEnabled = true;
let highContrastEnabled = false;
let callStartTime = null;
let callDurationTimer = null;
let currentRatingValue = 0;

// WebRTC Configuration
const rtcConfig = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
    ]
};

// Web Audio API Ringtone & Sound Synthesizer
let audioCtx = null;
let ringOscillator = null;
let ringIntervalId = null;

function initAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSound(type) {
    try {
        initAudioContext();
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        const now = audioCtx.currentTime;

        if (type === 'connect') {
            // Beep upbeat
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.setValueAtTime(650, now + 0.15);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
            osc.start(now);
            osc.stop(now + 0.4);
        } else if (type === 'disconnect') {
            // Beep downbeat
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.setValueAtTime(300, now + 0.15);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
            osc.start(now);
            osc.stop(now + 0.4);
        }
    } catch (e) {
        console.error("Gagal memainkan suara:", e);
    }
}

function startRingtone() {
    try {
        initAudioContext();
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        
        // Custom ringtone: dual tone sound repeating every 2 seconds
        ringIntervalId = setInterval(() => {
            const now = audioCtx.currentTime;
            
            const osc1 = audioCtx.createOscillator();
            const osc2 = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(audioCtx.destination);
            
            osc1.frequency.setValueAtTime(440, now); // A4
            osc2.frequency.setValueAtTime(480, now); // beating frequency
            
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
            
            osc1.start(now);
            osc2.start(now);
            osc1.stop(now + 1.2);
            osc2.stop(now + 1.2);
        }, 1800);
    } catch (e) {
        console.error("Gagal memulai ringtone:", e);
    }
}

function stopRingtone() {
    if (ringIntervalId) {
        clearInterval(ringIntervalId);
        ringIntervalId = null;
    }
}

// Text-to-Speech (TTS)
function speak(text, force = false) {
    if (!ttsEnabled && !force) return;
    
    // Cancel current speaking
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID'; // Indonesian
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    
    window.speechSynthesis.speak(utterance);
}

// Accessibility hover handler
function addVoiceFeedback(element, text) {
    if (!element) return;
    element.addEventListener('focus', () => speak(text));
    element.addEventListener('mouseenter', () => {
        if (document.activeElement !== element) {
            speak(text);
        }
    });
}

// Speech-to-Text (STT) Voice Input
function startVoiceInput(targetInputId, customPrompt = "Silakan bicara bantuan apa yang Anda butuhkan.") {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        speak("Browser Anda tidak mendukung pengetikan suara.", true);
        alert("Perekaman suara tidak didukung pada browser ini. Harap gunakan Chrome atau Edge.");
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'id-ID';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    const voiceModal = document.getElementById('voice-modal');
    const voiceText = document.getElementById('voice-interim-text');
    const cancelBtn = document.getElementById('btn-cancel-voice');

    voiceModal.classList.add('active');
    voiceText.textContent = "Silakan bicara...";
    speak(customPrompt);

    recognition.start();

    let stopDueToResult = false;

    recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        document.getElementById(targetInputId).value = text;
        voiceText.textContent = `Dengar: "${text}"`;
        speak(`Hasil suara: ${text}.`, true);
        stopDueToResult = true;
        setTimeout(() => {
            voiceModal.classList.remove('active');
        }, 1500);
    };

    recognition.onerror = (event) => {
        console.error("Speech error", event);
        voiceText.textContent = "Error mendengarkan suara.";
        speak("Gagal mendengarkan suara. Silakan coba lagi.", true);
        setTimeout(() => {
            voiceModal.classList.remove('active');
        }, 1500);
    };

    recognition.onend = () => {
        if (!stopDueToResult) {
            voiceModal.classList.remove('active');
        }
    };

    cancelBtn.onclick = () => {
        recognition.abort();
        voiceModal.classList.remove('active');
        speak("Dibatalkan.");
    };
}

// View switcher
function showView(viewId) {
    document.querySelectorAll('.app-view').forEach(view => {
        view.classList.remove('active');
    });
    const nextView = document.getElementById(viewId);
    nextView.classList.add('active');
    
    // Voice description for each view transition
    if (viewId === 'view-welcome') {
        const activeStep = getActiveWelcomeStep();
        if (activeStep === 'welcome-step-role') {
            speak("Selamat datang di GUIDIA. Silakan pilih peran Anda. Tombol kuning di bawah untuk pengguna netra yang butuh bantuan. Tombol biru di kanan untuk relawan.");
        }
    } else if (viewId === 'view-lowvision') {
        if (currentUser) {
            document.getElementById('lv-dashboard-title').textContent = `Halo, ${currentUser.nama}`;
            speak(`Halo ${currentUser.nama}, Anda telah masuk ke dashboard bantuan GUIDIA. Gunakan formulir di sebelah kiri untuk mendikte atau mengetik bantuan Anda, lalu tekan tombol kirim di bawah.`);
        } else {
            speak("Dashboard pengguna netra. Gunakan formulir di sebelah kiri untuk meminta bantuan.");
        }
    } else if (viewId === 'view-volunteer') {
        if (currentUser) {
            document.getElementById('vol-dashboard-title').textContent = `Halo, ${currentUser.nama} (Relawan)`;
            speak(`Halo ${currentUser.nama}, selamat datang di dashboard relawan. Menampilkan daftar permintaan bantuan aktif.`);
        } else {
            speak("Dashboard relawan. Menampilkan daftar permintaan bantuan aktif.");
        }
    } else if (viewId === 'view-videocall') {
        speak("Panggilan video call dimulai. Menghubungkan kamera dan mikrofon.");
    }
}

function getActiveWelcomeStep() {
    if (document.getElementById('welcome-step-role').style.display !== 'none') return 'welcome-step-role';
    if (document.getElementById('welcome-step-reg-lv').style.display !== 'none') return 'welcome-step-reg-lv';
    if (document.getElementById('welcome-step-reg-vol').style.display !== 'none') return 'welcome-step-reg-vol';
    return 'welcome-step-role';
}

function showWelcomeStep(stepId) {
    const steps = ['welcome-step-role', 'welcome-step-reg-lv', 'welcome-step-reg-vol'];
    steps.forEach(id => {
        document.getElementById(id).style.display = (id === stepId) ? 'block' : 'none';
    });
    
    if (stepId === 'welcome-step-role') {
        speak("Pilih peran Anda. Tunanetra butuh bantuan, atau Relawan yang ingin membantu.");
    } else if (stepId === 'welcome-step-reg-lv') {
        speak("Registrasi Tunanetra. Masukkan nama panggilan Anda atau gunakan tombol mikrofon untuk menyebutkan nama Anda.");
        setTimeout(() => document.getElementById('reg-lv-nama').focus(), 1500);
    } else if (stepId === 'welcome-step-reg-vol') {
        speak("Registrasi Relawan. Masukkan nama lengkap Anda dan alamat email Anda.");
        setTimeout(() => document.getElementById('reg-vol-nama').focus(), 1500);
    }
}

// REST API Authentication/Registration
async function handleRegister(role) {
    let payload = { role: role };
    
    if (role === 'lowvision') {
        const nama = document.getElementById('reg-lv-nama').value.trim();
        if (!nama) {
            speak("Nama tidak boleh kosong. Silakan isi atau diktekan nama panggilan Anda.", true);
            return;
        }
        payload.nama = nama;
    } else if (role === 'volunteer') {
        const nama = document.getElementById('reg-vol-nama').value.trim();
        const email = document.getElementById('reg-vol-email').value.trim();
        
        if (!nama) {
            alert("Nama Lengkap tidak boleh kosong");
            return;
        }
        if (!email) {
            alert("Alamat Email tidak boleh kosong");
            return;
        }
        payload.nama = nama;
        payload.email = email;
    }
    
    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        const data = await response.json();
        if (response.ok) {
            currentUser = data.user;
            currentRole = role;
            sessionStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            // Go to their dashboard
            if (role === 'lowvision') {
                updateLowVisionStatus('empty');
                showView('view-lowvision');
            } else {
                showView('view-volunteer');
                loadVolunteerQueue();
                updateVolunteerStats();
                startVolunteerPolling();
            }
        } else {
            speak(`Pendaftaran gagal: ${data.message}`, true);
            alert(`Gagal: ${data.message}`);
        }
    } catch (e) {
        console.error(e);
        speak("Terjadi kesalahan jaringan saat mendaftar.", true);
    }
}

let volunteerPollInterval = null;
function startVolunteerPolling() {
    if (volunteerPollInterval) clearInterval(volunteerPollInterval);
    volunteerPollInterval = setInterval(() => {
        if (currentRole === 'volunteer' && activeRequestId === null) {
            loadVolunteerQueue();
        } else {
            clearInterval(volunteerPollInterval);
        }
    }, 4000);
}

// Low Vision Request Management
async function submitHelpRequest() {
    const titleInput = document.getElementById('lv-title');
    const descInput = document.getElementById('lv-desc');
    
    const judul = titleInput.value.trim();
    const deskripsi = descInput.value.trim();
    
    if (!judul) {
        speak("Judul permintaan tidak boleh kosong.", true);
        return;
    }
    
    try {
        speak("Mengirim permintaan bantuan...");
        const response = await fetch('/api/requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                judul: judul, 
                deskripsi: deskripsi,
                creator_nama: currentUser ? currentUser.nama : "Tunanetra"
            })
        });
        
        const data = await response.json();
        if (response.ok) {
            activeRequestId = data.request.request_id;
            activeRequestObj = data.request;
            titleInput.value = '';
            descInput.value = '';
            
            // Join Room via Socket.IO
            socket.emit('join-request-room', { request_id: activeRequestId, role: 'lowvision' });
            
            updateLowVisionStatus('waiting', data.request);
            speak("Permintaan berhasil dikirim. Menunggu volunteer terhubung.");
        } else {
            speak(`Gagal: ${data.message}`, true);
        }
    } catch (e) {
        console.error(e);
        speak("Terjadi kesalahan jaringan.", true);
    }
}

function updateLowVisionStatus(state, requestData = null) {
    const container = document.getElementById('lv-status-container');
    if (state === 'empty') {
        container.innerHTML = `
            <div class="status-empty">
                <i class="fa-solid fa-circle-info"></i>
                <p>Belum ada permintaan aktif. Buat permintaan di samping untuk terhubung dengan volunteer.</p>
            </div>
        `;
    } else if (state === 'waiting') {
        container.innerHTML = `
            <div class="status-active">
                <i class="fa-solid fa-phone-volume pulse-icon"></i>
                <h4>Menunggu Relawan...</h4>
                <p>Judul: <strong>${requestData.judul}</strong></p>
                <p>Permintaan Anda sedang disebarkan ke volunteer kami.</p>
                <button id="btn-cancel-request-active" class="btn-cancel-request">Batalkan Permintaan</button>
            </div>
        `;
        
        // Voice guides for elements
        addVoiceFeedback(document.getElementById('btn-cancel-request-active'), "Batalkan permintaan bantuan aktif Anda");

        document.getElementById('btn-cancel-request-active').onclick = async () => {
            if (confirm("Batalkan permintaan ini?")) {
                await cancelActiveRequest();
            }
        };
        startRingtone();
    }
}

async function cancelActiveRequest() {
    if (!activeRequestId) return;
    try {
        stopRingtone();
        const response = await fetch(`/api/requests/${activeRequestId}`, {
            method: 'DELETE'
        });
        if (response.ok) {
            socket.emit('leave-request-room', { request_id: activeRequestId, role: 'lowvision' });
            activeRequestId = null;
            activeRequestObj = null;
            updateLowVisionStatus('empty');
            speak("Permintaan bantuan telah dibatalkan.", true);
        }
    } catch (e) {
        console.error(e);
    }
}

// Volunteer Request Queue
async function loadVolunteerQueue() {
    const listContainer = document.getElementById('vol-request-list');
    try {
        const response = await fetch('/api/requests');
        const data = await response.json();
        
        if (data.requests.length === 0) {
            listContainer.innerHTML = `
                <div class="loading-state">
                    <i class="fa-solid fa-check-circle" style="color: var(--success); font-size: 2.5rem;"></i>
                    <p>Semua beres! Belum ada permintaan bantuan yang masuk saat ini.</p>
                </div>
            `;
            return;
        }
        
        listContainer.innerHTML = '';
        data.requests.forEach(req => {
            const item = document.createElement('div');
            item.className = 'request-item';
            item.innerHTML = `
                <div class="req-info">
                    <h4>${req.judul}</h4>
                    <p>${req.deskripsi || 'Tidak ada deskripsi tambahan'}</p>
                    <p style="font-size: 0.85rem; color: var(--accent-lv); margin-top: 5px;">
                        <i class="fa-solid fa-user"></i> Dari Tunanetra: <strong>${req.creator_nama || 'Tunanetra'}</strong>
                    </p>
                    <span class="req-badge">${req.status}</span>
                </div>
                <button class="btn-accept-req" data-id="${req.request_id}">
                    <i class="fa-solid fa-phone"></i> Bantu Sekarang
                </button>
            `;
            listContainer.appendChild(item);
            
            // Add click event for accept button
            item.querySelector('.btn-accept-req').onclick = () => {
                acceptRequest(req.request_id, req);
            };
        });
        
    } catch (e) {
        console.error(e);
        listContainer.innerHTML = '<p class="error-msg">Gagal memuat daftar permintaan bantuan.</p>';
    }
}

async function acceptRequest(requestId, requestObj) {
    try {
        const volNama = currentUser ? currentUser.nama : "Volunteer";
        speak(`Menghubungkan panggilan bantuan dari ${requestObj.creator_nama || 'Tunanetra'}...`);
        
        const response = await fetch(`/api/requests/${requestId}/accept`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ volunteer_nama: volNama })
        });
        const data = await response.json();
        if (response.ok) {
            activeRequestId = requestId;
            activeRequestObj = data.request;
            
            socket.emit('join-request-room', { request_id: requestId, role: 'volunteer' });
            
            // Increment total help count on UI
            const totalHelp = document.getElementById('stat-total-help');
            totalHelp.textContent = parseInt(totalHelp.textContent) + 1;
            
            // Show call view
            showView('view-videocall');
            
            // Set dynamic titles in Call UI
            document.getElementById('call-title').textContent = `Membantu: ${requestObj.creator_nama || 'Tunanetra'}`;
            document.getElementById('call-status-text').textContent = `Menghubungkan dengan ${requestObj.creator_nama || 'Tunanetra'}...`;
            
            initiateCall();
        } else {
            alert(data.message);
        }
    } catch (e) {
        console.error(e);
    }
}

async function updateVolunteerStats() {
    try {
        const response = await fetch('/api/volunteer/stats');
        const data = await response.json();
        document.getElementById('vol-rating-badge').innerHTML = `<i class="fa-solid fa-star"></i> Rating: ${data.avg_rating.toFixed(1)}`;
        document.getElementById('stat-avg-rating').textContent = data.avg_rating.toFixed(1);
    } catch (e) {
        console.error(e);
    }
}

// WEBRTC VIDEO CALL IMPLEMENTATION
async function initiateCall() {
    try {
        if (!navigator.mediaDevices) {
            throw new Error("SecurityError: mediaDevices tidak tersedia. WebRTC membutuhkan konteks aman (HTTPS atau localhost/127.0.0.1) untuk mengakses kamera/mikrofon.");
        }

        // 1. Get User Media with fallback
        try {
            localStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });
        } catch (mediaError) {
            console.warn("Gagal mendapatkan video+audio, mencoba audio saja:", mediaError);
            try {
                localStream = await navigator.mediaDevices.getUserMedia({
                    video: false,
                    audio: true
                });
            } catch (audioError) {
                console.warn("Gagal mendapatkan audio saja, mencoba video saja:", audioError);
                localStream = await navigator.mediaDevices.getUserMedia({
                    video: true,
                    audio: false
                });
            }
        }
        
        document.getElementById('local-video').srcObject = localStream;
        
        // 2. Setup RTCPeerConnection
        peerConnection = new RTCPeerConnection(rtcConfig);
        
        // 3. Add local tracks to peer connection
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
        
        // 4. Remote stream event handler
        peerConnection.ontrack = (event) => {
            const remoteVideo = document.getElementById('remote-video');
            if (remoteVideo.srcObject !== event.streams[0]) {
                remoteVideo.srcObject = event.streams[0];
                document.getElementById('remote-video-placeholder').style.display = 'none';
                playSound('connect');
                startCallTimer();
                
                const opponentName = (currentRole === 'lowvision') 
                    ? (activeRequestObj ? activeRequestObj.volunteer_nama : "Volunteer")
                    : (activeRequestObj ? activeRequestObj.creator_nama : "Tunanetra");
                
                speak(`Video call terhubung dengan ${opponentName}. Silakan berkomunikasi.`);
            }
        };
        
        // 5. ICE candidate event handler
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit('ice-candidate', {
                    request_id: activeRequestId,
                    candidate: event.candidate
                });
            }
        };

        // If Role is volunteer, initiate offer (Caller)
        if (currentRole === 'volunteer') {
            const offer = await peerConnection.createOffer();
            await peerConnection.setLocalDescription(offer);
            
            socket.emit('call-offer', {
                request_id: activeRequestId,
                offer: offer
            });
        }
        
    } catch (e) {
        console.error("Gagal inisiasi video call:", e);
        let errorMsg = "Akses Kamera/Mic Gagal";
        let spokenMsg = "Gagal mengakses kamera atau mikrofon Anda. Mohon izinkan akses browser.";
        
        if (e.message && e.message.includes("HTTPS")) {
            errorMsg = "Konteks Tidak Aman";
            spokenMsg = "Browser memblokir kamera karena koneksi HTTP tidak aman. Silakan gunakan alamat localhost, 127.0.0.1, atau aktifkan HTTPS.";
            alert("WebRTC membutuhkan HTTPS atau localhost/127.0.0.1 untuk mengakses kamera dan mikrofon. Browser memblokir akses jika menggunakan HTTP dengan alamat IP lokal.");
        } else {
            alert("Akses kamera atau mikrofon ditolak atau tidak tersedia.\n\nDetail: " + e.message);
        }
        
        document.getElementById('call-status-text').textContent = errorMsg;
        speak(spokenMsg, true);
    }
}

// Call Signaling handlers
socket.on('call-offer-received', async (data) => {
    if (!peerConnection) {
        await initiateCall();
    }
    
    try {
        stopRingtone();
        await peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        
        socket.emit('call-answer', {
            request_id: activeRequestId,
            answer: answer
        });
        
    } catch (e) {
        console.error("Error on call-offer-received:", e);
    }
});

socket.on('call-answer-received', async (data) => {
    try {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
    } catch (e) {
        console.error("Error on call-answer-received:", e);
    }
});

socket.on('ice-candidate-received', async (data) => {
    try {
        if (peerConnection) {
            await peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
        }
    } catch (e) {
        console.error("Error adding ICE candidate:", e);
    }
});

socket.on('call-ended-by-peer', () => {
    const opponentName = (currentRole === 'lowvision') 
        ? (activeRequestObj ? activeRequestObj.volunteer_nama : "Relawan")
        : (activeRequestObj ? activeRequestObj.creator_nama : "Tunanetra");
    speak(`Panggilan diakhiri oleh ${opponentName}.`, true);
    hangupCall(false); // End local view but don't notify peer again
});

// Volunteer accepted call notify for Low-Vision
socket.on('volunteer-accepted', (data) => {
    stopRingtone();
    if (activeRequestObj) {
        activeRequestObj.volunteer_nama = data.volunteer_nama;
    }
    
    speak(`Bantuan Anda diterima oleh ${data.volunteer_nama}. Membuka video call...`);
    showView('view-videocall');
    
    // Set dynamic titles in Call UI
    document.getElementById('call-title').textContent = `Membantu: ${data.volunteer_nama}`;
    document.getElementById('call-status-text').textContent = `Menghubungkan dengan ${data.volunteer_nama}...`;
    
    initiateCall();
});

// Call controls
function toggleAudio() {
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        const btn = document.getElementById('btn-call-mute');
        if (audioTrack.enabled) {
            btn.classList.remove('disabled');
            btn.innerHTML = `<i class="fa-solid fa-microphone"></i>`;
            speak("Mikrofon dinyalakan");
        } else {
            btn.classList.add('disabled');
            btn.innerHTML = `<i class="fa-solid fa-microphone-slash"></i>`;
            speak("Mikrofon dimatikan");
        }
    }
}

function toggleVideo() {
    const videoTrack = localStream.getVideoTracks()[0];
    if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        const btn = document.getElementById('btn-call-camera');
        if (videoTrack.enabled) {
            btn.classList.remove('disabled');
            btn.innerHTML = `<i class="fa-solid fa-video"></i>`;
            speak("Kamera diaktifkan");
        } else {
            btn.classList.add('disabled');
            btn.innerHTML = `<i class="fa-solid fa-video-slash"></i>`;
            speak("Kamera dinonaktifkan");
        }
    }
}

function hangupCall(notifyPeer = true) {
    playSound('disconnect');
    stopCallTimer();
    stopRingtone();
    
    if (notifyPeer && activeRequestId) {
        socket.emit('end-call', { request_id: activeRequestId });
    }
    
    // Release Media Stream tracks
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    // Close PeerConnection
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }
    
    // Clear video elements
    document.getElementById('local-video').srcObject = null;
    document.getElementById('remote-video').srcObject = null;
    document.getElementById('remote-video-placeholder').style.display = 'flex';
    document.getElementById('call-status-text').textContent = "Menghubungkan Panggilan...";
    
    // Clear chat overlay
    document.getElementById('chat-overlay').classList.remove('active');
    document.getElementById('chat-messages').innerHTML = '';
    
    const endedRequestId = activeRequestId;
    activeRequestId = null;
    activeRequestObj = null;
    
    if (currentRole === 'lowvision') {
        updateLowVisionStatus('empty');
        showView('view-lowvision');
        
        // Show Rating Dialog to the Low-Vision User
        openRatingModal(endedRequestId);
    } else {
        showView('view-volunteer');
        loadVolunteerQueue();
    }
}

// Call duration counter helper
function startCallTimer() {
    callStartTime = Date.now();
    const durationEl = document.getElementById('call-duration');
    durationEl.textContent = "00:00";
    
    callDurationTimer = setInterval(() => {
        const diff = Date.now() - callStartTime;
        const mins = Math.floor(diff / 60000).toString().padStart(2, '0');
        const secs = Math.floor((diff % 60000) / 1000).toString().padStart(2, '0');
        durationEl.textContent = `${mins}:${secs}`;
    }, 1000);
}

function stopCallTimer() {
    if (callDurationTimer) {
        clearInterval(callDurationTimer);
        callDurationTimer = null;
    }
}

// RATING DIALOG
function openRatingModal(requestId) {
    const modal = document.getElementById('rating-modal');
    modal.classList.add('active');
    speak("Panggilan selesai. Silakan beri penilaian untuk relawan Anda dari satu sampai lima bintang di layar.", true);
    
    currentRatingValue = 5; // Default rating
    updateStarUI(5);
    modal.focus();
}

function updateStarUI(val) {
    document.querySelectorAll('.star-btn').forEach(btn => {
        const starVal = parseInt(btn.getAttribute('data-value'));
        if (starVal <= val) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

document.querySelectorAll('.star-btn').forEach(btn => {
    btn.onclick = () => {
        currentRatingValue = parseInt(btn.getAttribute('data-value'));
        updateStarUI(currentRatingValue);
        speak(`Bintang ${currentRatingValue}`);
    };
    
    const valText = btn.getAttribute('data-value');
    addVoiceFeedback(btn, `Berikan nilai bintang ${valText}`);
});

document.getElementById('btn-submit-rating').onclick = async () => {
    try {
        speak("Mengirim penilaian. Terima kasih.");
        await fetch('/api/rating', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rating: currentRatingValue })
        });
    } catch (e) {
        console.error(e);
    }
    document.getElementById('rating-modal').classList.remove('active');
};

addVoiceFeedback(document.getElementById('btn-submit-rating'), "Kirim penilaian Anda sekarang");

// TEXT CHAT DURING CALL
const toggleChatBtn = document.getElementById('btn-toggle-chat');
const chatOverlay = document.getElementById('chat-overlay');
const closeChatBtn = document.getElementById('btn-close-chat');
const sendChatBtn = document.getElementById('btn-send-chat');
const chatInput = document.getElementById('chat-input');
const chatMessages = document.getElementById('chat-messages');

toggleChatBtn.onclick = () => {
    chatOverlay.classList.toggle('active');
    if (chatOverlay.classList.contains('active')) {
        chatInput.focus();
        speak("Membuka obrolan teks.");
    } else {
        speak("Menutup obrolan teks.");
    }
};

closeChatBtn.onclick = () => {
    chatOverlay.classList.remove('active');
    speak("Menutup obrolan teks.");
};

sendChatBtn.onclick = sendTextMessage;
chatInput.onkeydown = (e) => {
    if (e.key === 'Enter') {
        sendTextMessage();
    }
};

function sendTextMessage() {
    const text = chatInput.value.trim();
    if (!text || !activeRequestId) return;
    
    socket.emit('chat-message', {
        request_id: activeRequestId,
        sender: currentRole,
        message: text
    });
    
    appendChatMessage('sent', text);
    chatInput.value = '';
}

// VOICE NOTE RECORDING DURING CALL
const voiceNoteBtn = document.getElementById('btn-voice-note');
let mediaRecorder = null;
let audioChunks = [];
let isRecordingVoiceNote = false;
let voiceNoteSpeechRecognition = null;
let voiceNoteTranscript = "";

if (voiceNoteBtn) {
    voiceNoteBtn.onclick = async () => {
        if (!isRecordingVoiceNote) {
            audioChunks = [];
            voiceNoteTranscript = "";
            
            // Start Speech Recognition concurrently
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (SpeechRecognition) {
                try {
                    voiceNoteSpeechRecognition = new SpeechRecognition();
                    voiceNoteSpeechRecognition.lang = 'id-ID';
                    voiceNoteSpeechRecognition.interimResults = false;
                    voiceNoteSpeechRecognition.maxAlternatives = 1;
                    voiceNoteSpeechRecognition.onresult = (event) => {
                        voiceNoteTranscript = event.results[0][0].transcript;
                        console.log("Transkripsi voice note:", voiceNoteTranscript);
                    };
                    voiceNoteSpeechRecognition.onerror = (e) => {
                        console.warn("Speech recognition error during voice note:", e);
                    };
                    voiceNoteSpeechRecognition.start();
                } catch (e) {
                    console.warn("Gagal memulai speech recognition:", e);
                }
            }

            try {
                let stream = localStream;
                if (!stream) {
                    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                }
                
                mediaRecorder = new MediaRecorder(stream);
                mediaRecorder.ondataavailable = (event) => {
                    if (event.data.size > 0) {
                        audioChunks.push(event.data);
                    }
                };
                
                mediaRecorder.onstop = () => {
                    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                    const reader = new FileReader();
                    reader.readAsDataURL(audioBlob);
                    reader.onloadend = () => {
                        const base64Audio = reader.result;
                        // Delay sedikit agar event onresult dari SpeechRecognition sempat selesai terpanggil
                        setTimeout(() => {
                            sendVoiceNoteMessage(voiceNoteTranscript, base64Audio);
                        }, 500);
                    };
                };
                
                mediaRecorder.start();
                isRecordingVoiceNote = true;
                voiceNoteBtn.classList.add('recording');
                voiceNoteBtn.innerHTML = `<i class="fa-solid fa-stop"></i>`;
                speak("Mulai merekam pesan suara. Silakan bicara.");
            } catch (err) {
                console.error("Gagal merekam pesan suara:", err);
                speak("Gagal mengakses mikrofon untuk merekam.", true);
            }
        } else {
            // Stop both
            if (voiceNoteSpeechRecognition) {
                try {
                    voiceNoteSpeechRecognition.stop();
                } catch (e) {
                    console.warn(e);
                }
            }
            if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                mediaRecorder.stop();
            }
            isRecordingVoiceNote = false;
            voiceNoteBtn.classList.remove('recording');
            voiceNoteBtn.innerHTML = `<i class="fa-solid fa-microphone"></i>`;
            speak("Perekaman selesai. Mengirim pesan suara.");
        }
    };
    addVoiceFeedback(voiceNoteBtn, "Rekam dan kirim pesan suara ke obrolan.");
}

function sendVoiceNoteMessage(transcript, base64Audio) {
    if (!activeRequestId) return;
    const messagePayload = `[VOICE_NOTE]${transcript}|||${base64Audio}`;
    
    socket.emit('chat-message', {
        request_id: activeRequestId,
        sender: currentRole,
        message: messagePayload
    });
    
    appendChatMessage('sent', messagePayload);
}

function appendChatMessage(direction, text) {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${direction}`;
    
    if (text.startsWith('[VOICE_NOTE]')) {
        const payload = text.substring(12);
        const parts = payload.split('|||');
        const transcript = parts[0] || '';
        const audioSrc = parts[1] || '';
        
        let bubbleHtml = `
            <div style="font-size:0.75rem; opacity:0.7; margin-bottom:4px;"><i class="fa-solid fa-microphone"></i> Pesan Suara</div>
        `;
        if (transcript) {
            bubbleHtml += `<div style="font-style: italic; background: rgba(0,0,0,0.08); color: var(--text-primary); padding: 8px 12px; border-radius: 8px; margin-bottom: 8px; font-size: 0.85rem; border-left: 3px solid var(--accent-vol);">"${transcript}"</div>`;
        }
        bubbleHtml += `<audio controls src="${audioSrc}" style="max-width: 100%; display: block; margin-top: 5px; height: 35px;"></audio>`;
        bubble.innerHTML = bubbleHtml;
    } else {
        bubble.textContent = text;
    }
    
    chatMessages.appendChild(bubble);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    if (direction === 'received') {
        if (text.startsWith('[VOICE_NOTE]')) {
            const payload = text.substring(12);
            const parts = payload.split('|||');
            const transcript = parts[0];
            if (transcript) {
                speak(`Ada pesan suara masuk: "${transcript}"`);
            } else {
                speak("Ada pesan suara baru masuk.");
            }
        } else {
            speak(`Pesan masuk: ${text}`);
        }
    }
}



socket.on('chat-message-received', (data) => {
    appendChatMessage('received', data.message);
});

// Accessibility settings
const btnContrast = document.getElementById('btn-toggle-contrast');
const btnTts = document.getElementById('btn-toggle-tts');

btnContrast.onclick = () => {
    highContrastEnabled = !highContrastEnabled;
    if (highContrastEnabled) {
        document.body.classList.add('high-contrast');
        btnContrast.classList.add('active');
        speak("Mode kontras tinggi diaktifkan.", true);
    } else {
        document.body.classList.remove('high-contrast');
        btnContrast.classList.remove('active');
        speak("Mode kontras tinggi dimatikan.", true);
    }
};

btnTts.onclick = () => {
    ttsEnabled = !ttsEnabled;
    if (ttsEnabled) {
        btnTts.classList.remove('disabled');
        btnTts.classList.add('active');
        btnTts.querySelector('.btn-text').textContent = "Suara Aktif";
        speak("Panduan suara diaktifkan.", true);
    } else {
        btnTts.classList.remove('active');
        btnTts.classList.add('disabled');
        btnTts.querySelector('.btn-text').textContent = "Suara Mati";
        speak("Panduan suara dinonaktifkan.", true);
    }
};

// Welcome View Button Click Bindings (Step 1 -> Step 2)
document.getElementById('btn-choose-lowvision').onclick = () => {
    showWelcomeStep('welcome-step-reg-lv');
};

document.getElementById('btn-choose-volunteer').onclick = () => {
    showWelcomeStep('welcome-step-reg-vol');
};

// Back Buttons inside Registration Cards (Step 2 -> Step 1)
document.getElementById('btn-reg-lv-back').onclick = () => {
    showWelcomeStep('welcome-step-role');
};

document.getElementById('btn-reg-vol-back').onclick = () => {
    showWelcomeStep('welcome-step-role');
};

// Submit Registration Buttons
document.getElementById('btn-submit-reg-lv').onclick = () => handleRegister('lowvision');
document.getElementById('btn-submit-reg-vol').onclick = () => handleRegister('volunteer');

// Submit name on pressing Enter in registrations
document.getElementById('reg-lv-nama').onkeydown = (e) => {
    if (e.key === 'Enter') handleRegister('lowvision');
};
document.getElementById('reg-vol-nama').onkeydown = (e) => {
    if (e.key === 'Enter') document.getElementById('reg-vol-email').focus();
};
document.getElementById('reg-vol-email').onkeydown = (e) => {
    if (e.key === 'Enter') handleRegister('volunteer');
};

// Dashboard Back Button handlers (Logout)
document.getElementById('btn-lv-back').onclick = () => {
    if (confirm("Keluar dari dashboard dan hapus sesi Anda?")) {
        cancelActiveRequest();
        sessionStorage.removeItem('currentUser');
        currentUser = null;
        currentRole = null;
        
        // Clear registration inputs
        document.getElementById('reg-lv-nama').value = '';
        
        showWelcomeStep('welcome-step-role');
        showView('view-welcome');
    }
};

document.getElementById('btn-vol-back').onclick = () => {
    if (confirm("Keluar dari dashboard dan hapus sesi Anda?")) {
        sessionStorage.removeItem('currentUser');
        currentUser = null;
        currentRole = null;
        
        // Clear registration inputs
        document.getElementById('reg-vol-nama').value = '';
        document.getElementById('reg-vol-email').value = '';
        
        showWelcomeStep('welcome-step-role');
        showView('view-welcome');
    }
};

// Submit request on Low Vision
document.getElementById('btn-submit-request').onclick = submitHelpRequest;

// Voice recording triggers
document.getElementById('btn-voice-reg-nama').onclick = () => startVoiceInput('reg-lv-nama', "Sebutkan nama panggilan Anda setelah bunyi bip.");
document.getElementById('btn-voice-title').onclick = () => startVoiceInput('lv-title');
document.getElementById('btn-voice-desc').onclick = () => startVoiceInput('lv-desc');

// Call Controls Action Bindings
document.getElementById('btn-call-mute').onclick = toggleAudio;
document.getElementById('btn-call-camera').onclick = toggleVideo;
document.getElementById('btn-call-hangup').onclick = () => {
    if (confirm("Apakah Anda ingin mengakhiri panggilan bantuan ini?")) {
        hangupCall(true);
    }
};

// Initial Accessibility Voice overs
addVoiceFeedback(btnContrast, "Aktifkan atau matikan mode tampilan kontras tinggi hitam dan kuning.");
addVoiceFeedback(btnTts, "Aktifkan atau matikan suara pemandu otomatis.");
addVoiceFeedback(document.getElementById('btn-choose-lowvision'), "Saya butuh bantuan. Masuk sebagai pengguna tunanetra.");
addVoiceFeedback(document.getElementById('btn-choose-volunteer'), "Saya ingin membantu. Masuk sebagai relawan.");
addVoiceFeedback(document.getElementById('reg-lv-nama'), "Kolom nama panggilan. Ketik nama panggilan Anda di sini.");
addVoiceFeedback(document.getElementById('btn-voice-reg-nama'), "Gunakan pengetikan suara untuk menyebutkan nama panggilan Anda.");
addVoiceFeedback(document.getElementById('btn-submit-reg-lv'), "Tekan tombol ini untuk masuk ke dashboard utama tunanetra.");
addVoiceFeedback(document.getElementById('btn-reg-lv-back'), "Kembali ke pemilihan peran.");
addVoiceFeedback(document.getElementById('btn-lv-back'), "Keluar dari akun Anda saat ini dan kembali ke halaman utama.");
addVoiceFeedback(document.getElementById('btn-vol-back'), "Keluar dari akun Anda saat ini dan kembali ke halaman utama.");
addVoiceFeedback(document.getElementById('lv-title'), "Masukkan judul bantuan. Contoh: membaca kemasan obat.");
addVoiceFeedback(document.getElementById('btn-voice-title'), "Gunakan pengetikan suara untuk memasukkan judul.");
addVoiceFeedback(document.getElementById('lv-desc'), "Masukkan penjelasan tambahan bantuan secara detail.");
addVoiceFeedback(document.getElementById('btn-voice-desc'), "Gunakan pengetikan suara untuk memasukkan detail deskripsi.");
addVoiceFeedback(document.getElementById('btn-submit-request'), "Tekan tombol ini untuk langsung mencari relawan di sekitar Anda.");
addVoiceFeedback(document.getElementById('btn-call-mute'), "Matikan atau nyalakan suara mikrofon Anda.");
addVoiceFeedback(document.getElementById('btn-call-camera'), "Matikan atau nyalakan kamera video Anda.");
addVoiceFeedback(document.getElementById('btn-call-hangup'), "Tutup panggilan video call bantuan ini sekarang.");
addVoiceFeedback(document.getElementById('btn-toggle-chat'), "Buka atau tutup jendela obrolan teks.");

// Init on load with session restoration
window.onload = () => {
    // Hide registrations initially
    document.getElementById('welcome-step-reg-lv').style.display = 'none';
    document.getElementById('welcome-step-reg-vol').style.display = 'none';
    document.getElementById('welcome-step-role').style.display = 'block';

    const savedUser = sessionStorage.getItem('currentUser');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            currentRole = currentUser.role;
            
            if (currentRole === 'lowvision') {
                updateLowVisionStatus('empty');
                showView('view-lowvision');
            } else if (currentRole === 'volunteer') {
                showView('view-volunteer');
                loadVolunteerQueue();
                updateVolunteerStats();
                startVolunteerPolling();
            }
        } catch (e) {
            console.error("Gagal merestorasi sesi:", e);
            sessionStorage.removeItem('currentUser');
            showView('view-welcome');
        }
    } else {
        showView('view-welcome');
    }
};
