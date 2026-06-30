import os
from flask import Flask, render_template, request, jsonify
from flask_socketio import SocketIO, emit, join_room, leave_room
from storage.request_bantuan import RequestBantuan
from model.rating import Rating
from service.validator import Validator
from model.user import LowVisionUser, Volunteer, Admin
from model.tugas import Tugas
from model.notifikasi import Notifikasi
from model.custom_exceptions import ValidationException, RequestNotFoundException

app = Flask(__name__)
app.config['SECRET_KEY'] = 'guidia-secret-key-12345!'
socketio = SocketIO(app, cors_allowed_origins="*")

# In-memory database simulation
id_request = 1
user_id_counter = 1
registered_users = {}
volunteer_ratings = [5, 4, 5, 4, 5]  # Nilai default dari rating.py

@app.route('/')
def index():
    return render_template('index.html')

# REST API for User Registration
@app.route('/api/register', methods=['POST'])
def register_user():
    global user_id_counter
    data = request.get_json()
    role = data.get('role', '')
    nama = data.get('nama', '').strip()
    email = data.get('email', '').strip()
    
    try:
        if role == 'lowvision':
            # PILAR 1: Validasi input menggunakan static method kelas Validator
            Validator.validasi_nama(nama)
            # Auto-generate email for lowvision user to simplify form
            generated_email = f"{nama.lower().replace(' ', '_')}_{user_id_counter}@guidia.local"
            user_obj = LowVisionUser(user_id_counter, nama, generated_email)
        elif role == 'volunteer':
            # PILAR 1: Validasi input untuk nama dan email
            Validator.validasi_nama(nama)
            Validator.validasi_email(email)
            user_obj = Volunteer(user_id_counter, nama, email)
        else:
            return jsonify({"status": "error", "message": "Peran tidak valid"}), 400
            
        registered_users[user_id_counter] = user_obj
        user_data = {
            "user_id": user_id_counter,
            "nama": nama,
            "email": user_obj.get_email(),
            "role": role,
            "info": user_obj.info()
        }
        user_id_counter += 1
        return jsonify({"status": "success", "user": user_data}), 201
    except ValidationException as e:
        # PILAR 3: Exception handling khusus untuk error validasi input
        return jsonify({"status": "error", "message": str(e)}), 400

# REST API for Request Bantuan
@app.route('/api/requests', methods=['GET'])
def get_requests():
    # Only return requests with status "Menunggu"
    active_requests = [
        req.to_dict() for req in RequestBantuan.daftar_request 
        if req.status == "Menunggu"
    ]
    return jsonify({"requests": active_requests})

@app.route('/api/requests', methods=['POST'])
def create_request():
    global id_request
    data = request.get_json()
    judul = data.get('judul', '')
    deskripsi = data.get('deskripsi', '')
    creator_nama = data.get('creator_nama', 'Tunanetra')
    
    try:
        # PILAR 1: Validasi judul agar tidak kosong
        Validator.validasi_judul(judul)
        
        # Cari objek LowVisionUser yang membuat request
        creator_obj = None
        for user in registered_users.values():
            if isinstance(user, LowVisionUser) and user.nama == creator_nama:
                creator_obj = user
                break
        
        # UML Method & Association: buatPermintaan()
        if creator_obj:
            new_request = creator_obj.buatPermintaan(id_request, judul, deskripsi)
        else:
            new_request = RequestBantuan(id_request, judul, deskripsi, creator_nama=creator_nama)
            new_request.buat_request()
            
        id_request += 1
        
        # Association: Kirim notifikasi sistem ke user
        notif = Notifikasi(notif_id=len(RequestBantuan.daftar_request), pesan=f"Request '{judul}' berhasil dibuat.")
        if creator_obj:
            creator_obj.daftar_notifikasi.append(notif)
            notif.kirim_notifikasi()
            
        # Broadcast to all volunteers that a new request has been created
        socketio.emit('new-request-alert', new_request.to_dict())
        
        return jsonify({
            "status": "success", 
            "request": new_request.to_dict()
        }), 201
    except ValidationException as e:
        # PILAR 3: Menangkap custom exception validasi
        return jsonify({"status": "error", "message": str(e)}), 400

@app.route('/api/requests/<int:req_id>', methods=['DELETE'])
def delete_request(req_id):
    try:
        # PILAR 2 (CRUD): Delete request bantuan berdasarkan ID
        RequestBantuan.delete_by_id(req_id)
        return jsonify({"status": "success", "message": "Request deleted"}), 200
    except RequestNotFoundException as e:
        # PILAR 3: Menangkap exception kustom jika ID tidak ditemukan (404)
        return jsonify({"status": "error", "message": str(e)}), 404

@app.route('/api/requests/<int:req_id>/accept', methods=['POST'])
def accept_request(req_id):
    data = request.get_json() or {}
    volunteer_nama = data.get('volunteer_nama', 'Volunteer')
    
    try:
        r = RequestBantuan.find_by_id(req_id)
        if r.status == "Menunggu":
            r.volunteer_nama = volunteer_nama
            
            # UML Method: ubah_status()
            r.ubah_status("Diproses")
            
            # Cari objek Volunteer yang menerima request
            volunteer_obj = None
            for user in registered_users.values():
                if isinstance(user, Volunteer) and user.nama == volunteer_nama:
                    volunteer_obj = user
                    break
            
            # Aggregation: terimaTugas()
            if volunteer_obj:
                tugas_obj = Tugas(tugas_id=req_id, request_bantuan=r)
                volunteer_obj.terimaTugas(tugas_obj)
                
                # Association: Tambah Notifikasi ke Volunteer
                notif = Notifikasi(notif_id=req_id * 100, pesan=f"Anda menerima tugas bantuan: {r.judul}")
                volunteer_obj.daftar_notifikasi.append(notif)
                notif.kirim_notifikasi()
            
            # Notify the room that a volunteer accepted, passing their name
            socketio.emit('volunteer-accepted', {"volunteer_nama": volunteer_nama}, room=str(req_id))
            return jsonify({"status": "success", "request": r.to_dict()}), 200
        return jsonify({"status": "error", "message": "Request tidak tersedia"}), 400
    except RequestNotFoundException as e:
        # PILAR 3: Menangkap exception jika target update tidak ditemukan
        return jsonify({"status": "error", "message": str(e)}), 404

# REST API for Rating Volunteer
@app.route('/api/rating', methods=['POST'])
def add_rating():
    data = request.get_json()
    
    # PILAR 1 & PILAR 3: Validasi input angka rating dan Exception handling
    try:
        rating_value = int(data.get('rating', 5))
    except (ValueError, TypeError):
        return jsonify({"status": "error", "message": "Rating harus berupa angka integer"}), 400
        
    if 1 <= rating_value <= 5:
        volunteer_ratings.append(rating_value)
        
        # Cari tugas dan user pembuat untuk memberikan rating via UML Method
        # Ini menyimulasikan aliran data PBO murni
        # (LowVisionUser -> beriRating -> Tugas -> Rating)
        try:
            # Cari request terakhir yang baru diselesaikan
            if len(RequestBantuan.daftar_request) > 0:
                last_req = RequestBantuan.daftar_request[-1]
                req_id = last_req.get_request_id()
                
                # Cari LowVisionUser yang membuat request
                creator_obj = None
                for user in registered_users.values():
                    if isinstance(user, LowVisionUser) and user.nama == last_req.creator_nama:
                        creator_obj = user
                        break
                
                # Cari Tugas di Volunteer
                target_tugas = None
                for user in registered_users.values():
                    if isinstance(user, Volunteer):
                        for t in user.daftar_tugas:
                            if t.get_tugas_id() == req_id:
                                target_tugas = t
                                break
                
                # LowVisionUser beriRating (UML Method & Composition)
                if creator_obj and target_tugas:
                    creator_obj.beriRating(target_tugas, rating_id=req_id * 10, nilai=rating_value, komentar="Bantuan Selesai")
        except Exception as ex:
            print(f"Pemberian objek rating UML dilewati: {str(ex)}")

        return jsonify({
            "status": "success", 
            "ratings": volunteer_ratings,
            # PILAR 4: Memanggil static method hitung_rata_rata dari kelas Rating
            "avg_rating": Rating.hitung_rata_rata(volunteer_ratings)
        }), 200
    return jsonify({"status": "error", "message": "Rating tidak valid (harus 1-5)"}), 400

@app.route('/api/volunteer/stats', methods=['GET'])
def get_volunteer_stats():
    avg = Rating.hitung_rata_rata(volunteer_ratings)
    return jsonify({
        "avg_rating": avg,
        "total_helps": len(volunteer_ratings) - 5  # Subtract default count
    })


# Socket.IO Real-time Events for WebRTC Signaling
@socketio.on('join-request-room')
def on_join(data):
    room = str(data['request_id'])
    role = data['role']
    join_room(room)
    print(f"User with role '{role}' joined room '{room}'")

@socketio.on('leave-request-room')
def on_leave(data):
    room = str(data['request_id'])
    role = data['role']
    leave_room(room)
    print(f"User with role '{role}' left room '{room}'")

@socketio.on('call-offer')
def on_call_offer(data):
    room = str(data['request_id'])
    # Send offer to the other peer in the room
    emit('call-offer-received', {"offer": data['offer']}, room=room, include_self=False)

@socketio.on('call-answer')
def on_call_answer(data):
    room = str(data['request_id'])
    # Send answer to the other peer in the room
    emit('call-answer-received', {"answer": data['answer']}, room=room, include_self=False)

@socketio.on('ice-candidate')
def on_ice_candidate(data):
    room = str(data['request_id'])
    # Send candidate to the other peer in the room
    emit('ice-candidate-received', {"candidate": data['candidate']}, room=room, include_self=False)

@socketio.on('chat-message')
def on_chat_message(data):
    room = str(data['request_id'])
    emit('chat-message-received', {
        "sender": data['sender'],
        "message": data['message']
    }, room=room, include_self=False)

@socketio.on('end-call')
def on_end_call(data):
    room = str(data['request_id'])
    try:
        # Temukan request
        r = RequestBantuan.find_by_id(int(room))
        # UML Method: ubah_status()
        r.ubah_status("Selesai")
        
        # Simulasikan penyelesaian tugas oleh Volunteer (Composition & Aggregation)
        for user in registered_users.values():
            if isinstance(user, Volunteer):
                for t in user.daftar_tugas:
                    if t.get_tugas_id() == int(room):
                        # UML Method & Composition: selesaikanTugas()
                        riwayat = user.selesaikanTugas(t, riwayat_id=int(room) * 20, detail_bantuan=f"Selesai membantu {r.creator_nama}")
                        
                        # Aggregation: Tambah RiwayatBantuan ke LowVisionUser pembuat
                        for lvu in registered_users.values():
                            if isinstance(lvu, LowVisionUser) and lvu.nama == r.creator_nama:
                                lvu.riwayat_bantuan_list.append(riwayat)
                                break
                        break
                        
    except RequestNotFoundException:
        print(f"Room/Request ID {room} tidak ditemukan saat menutup panggilan.")
    except Exception as e:
        print(f"Error saat memproses selesaikanTugas: {str(e)}")
        
    emit('call-ended-by-peer', room=room, include_self=False)

if __name__ == '__main__':
    print("Mulai Server GUIDIA di http://127.0.0.1:5000")
    # Run the server on all interfaces so local testing is easy
    socketio.run(app, host='0.0.0.0', port=5000, debug=True, allow_unsafe_werkzeug=True)