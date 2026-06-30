from model.custom_exceptions import RequestNotFoundException
from datetime import datetime

# =========================================================================
# PILAR 2: CRUD & PILAR 4: CLASS METHOD
# =========================================================================
# 1. CRUD (Create, Read, Update, Delete):
#    Operasi standar pengelolaan data.
# 
# 2. Class Method (@classmethod):
#    Digunakan untuk mengelola state tingkat class (in-memory simulator).
# =========================================================================

class RequestBantuan:
    # State tingkat Class (Database In-Memory untuk Request Bantuan)
    daftar_request = []

    def __init__(self, request_id, judul, deskripsi, lokasi="", tanggal_request=None, creator_nama="Tunanetra", volunteer_nama=None):
        self.__request_id = request_id  # Private sesuai diagram (- request_id)
        self.judul = judul              # Public sesuai diagram (+ judul)
        self.deskripsi = deskripsi      # Public sesuai diagram (+ deskripsi)
        self.lokasi = lokasi            # Public sesuai diagram (+ lokasi)
        self.tanggal_request = tanggal_request if tanggal_request else datetime.now().strftime("%Y-%m-%d %H:%M:%S")  # Public (+ tanggal_request)
        self.status = "Menunggu"        # Public sesuai diagram (+ status)
        
        # Atribut tambahan untuk penanganan Socket/Routing WebRTC
        self.creator_nama = creator_nama
        self.volunteer_nama = volunteer_nama

    # Getter untuk private attribute
    def get_request_id(self):
        return self.__not_null_id(self.__request_id)

    def __not_null_id(self, r_id):
        return int(r_id) if r_id is not None else 0

    def to_dict(self):
        return {
            "request_id": self.get_request_id(),
            "judul": self.judul,
            "deskripsi": self.deskripsi,
            "lokasi": self.lokasi,
            "tanggal_request": self.tanggal_request,
            "status": self.status,
            "creator_nama": self.creator_nama,
            "volunteer_nama": self.volunteer_nama
        }

    # === UML Methods ===
    def buat_request(self):
        self.status = "Menunggu"
        RequestBantuan.create(self)
        print(f"Request {self.get_request_id()} dibuat.")
        return True

    def ubah_status(self, status_baru):
        self.status = status_baru
        print(f"Request {self.get_request_id()} status diubah menjadi: {status_baru}")
        return True

    def batalkan_request(self):
        self.status = "Dibatalkan"
        print(f"Request {self.get_request_id()} dibatalkan.")
        return True

    # === [C]RUD - CREATE ===
    @classmethod
    def create(cls, request):
        """Menambahkan request baru ke database (Create)"""
        cls.daftar_request.append(request)

    # === C[R]UD - READ ===
    @classmethod
    def read(cls):
        """Membaca semua request yang ada (Read)"""
        if len(cls.daftar_request) == 0:
            print("Belum ada request")
            return

        for i, r in enumerate(cls.daftar_request):
            print(f"{i+1}. ID:{r.get_request_id()} | {r.judul} | {r.status}")

    # === C[R]UD - READ (by ID) ===
    @classmethod
    def find_by_id(cls, request_id):
        """Mencari request berdasarkan ID (Read Detail).
        Melemparkan RequestNotFoundException jika data tidak ditemukan.
        """
        for r in cls.daftar_request:
            if r.get_request_id() == int(request_id):
                return r
        raise RequestNotFoundException(request_id)

    # === CR[U]D - UPDATE ===
    @classmethod
    def update(cls, index, status_baru):
        """Memperbarui status request berdasarkan index (Update)"""
        try:
            cls.daftar_request[index].status = status_baru
        except IndexError:
            raise IndexError("Index request tidak valid")

    # === CR[U]D - UPDATE (by ID) ===
    @classmethod
    def update_status_by_id(cls, request_id, status_baru):
        """Memperbarui status request berdasarkan ID (Update by ID)"""
        r = cls.find_by_id(request_id)  # find_by_id akan raise RequestNotFoundException jika tidak ada
        r.status = status_baru
        return True

    # === CRU[D] - DELETE ===
    @classmethod
    def delete(cls, index):
        """Menghapus request berdasarkan index (Delete)"""
        try:
            cls.daftar_request.pop(index)
        except IndexError:
            raise IndexError("Index request tidak valid")

    # === CRU[D] - DELETE (by ID) ===
    @classmethod
    def delete_by_id(cls, request_id):
        """Menghapus request berdasarkan ID (Delete by ID)"""
        r = cls.find_by_id(request_id)  # find_by_id akan raise RequestNotFoundException jika tidak ada
        cls.daftar_request.remove(r)
        return True
