from abc import ABC, abstractmethod

class User(ABC):
    def __init__(self, user_id, nama, email, password="", no_telepon=""):
        self.__user_id = user_id
        self.nama = nama  # public as in class diagram (+ nama)
        self.__email = email
        self.__password = password
        self.__no_telepon = no_telepon
        
        # ASSOCIATION: User dan Notifikasi (User berasosiasi dengan Notifikasi)
        self.daftar_notifikasi = []

    # Getters
    def get_user_id(self):
        return self.__user_id

    def get_nama(self):
        return self.nama

    def get_email(self):
        return self.__email

    def get_password(self):
        return self.__password

    def get_no_telepon(self):
        return self.__no_telepon

    # Setters
    def set_nama(self, nama):
        self.nama = nama

    def set_email(self, email):
        self.__email = email

    def set_password(self, password):
        self.__password = password

    def set_no_telepon(self, no_telepon):
        self.__no_telepon = no_telepon

    # Methods
    def login(self):
        print(f"User {self.nama} logged in.")
        return True

    def logout(self):
        print(f"User {self.nama} logged out.")
        return True

    def update_profil(self, nama=None, email=None, password=None, no_telepon=None):
        if nama:
            self.nama = nama
        if email:
            self.__email = email
        if password:
            self.__password = password
        if no_telepon:
            self.__no_telepon = no_telepon
        print(f"Profil user {self.nama} berhasil diperbarui.")
        return True

    @abstractmethod
    def info(self):
        pass


class LowVisionUser(User):
    def __init__(self, user_id, nama, email, tingkat_penglihatan="Rendah", alamat="", password="", no_telepon=""):
        super().__init__(user_id, nama, email, password, no_telepon)
        self.__tingkatPenglihatan = tingkat_penglihatan
        self.__alamat = alamat

        # AGGREGATION: LowVisionUser dengan RiwayatBantuan (RiwayatBantuan bisa ada tanpa LowVisionUser)
        self.riwayat_bantuan_list = []

        # ASSOCIATION: LowVisionUser dengan RequestBantuan
        self.daftar_request = []

    # Getters & Setters
    def get_tingkat_penglihatan(self):
        return self.__tingkatPenglihatan

    def set_tingkat_penglihatan(self, tingkat):
        self.__tingkatPenglihatan = tingkat

    def get_alamat(self):
        return self.__alamat

    def set_alamat(self, alamat):
        self.__alamat = alamat

    # UML Methods
    def buatPermintaan(self, request_id, judul, deskripsi, lokasi="", tanggal_request=""):
        from storage.request_bantuan import RequestBantuan
        req = RequestBantuan(
            request_id=request_id,
            judul=judul,
            deskripsi=deskripsi,
            lokasi=lokasi,
            tanggal_request=tanggal_request,
            creator_nama=self.nama
        )
        # Association: add reference to list
        self.daftar_request.append(req)
        # Create in database simulation
        RequestBantuan.create(req)
        return req

    def lihatStatusPermintaan(self):
        return [f"ID: {req.get_request_id()} | Status: {req.status}" for req in self.daftar_request]

    def beriRating(self, tugas_obj, rating_id, nilai, komentar):
        # Composition: Tugas owns Rating
        rating = tugas_obj.buat_rating(rating_id, nilai, komentar)
        return rating

    def info(self):
        return "Low Vision User"


class Volunteer(User):
    def __init__(self, user_id, nama, email, status_aktif=True, keahlian="", password="", no_telepon=""):
        super().__init__(user_id, nama, email, password, no_telepon)
        self.__statusAktif = status_aktif
        self.__keahlian = keahlian

        # AGGREGATION: Volunteer dengan Tugas
        self.daftar_tugas = []

    # Getters & Setters
    def get_status_aktif(self):
        return self.__statusAktif

    def set_status_aktif(self, status):
        self.__statusAktif = status

    def get_keahlian(self):
        return self.__keahlian

    def set_keahlian(self, keahlian):
        self.__keahlian = keahlian

    # UML Methods
    def terimaTugas(self, tugas):
        tugas.set_status("Diproses")
        if tugas not in self.daftar_tugas:
            self.daftar_tugas.append(tugas)
        print(f"Volunteer {self.nama} menerima tugas {tugas.get_tugas_id()}.")

    def tolakTugas(self, tugas):
        tugas.set_status("Ditolak")
        print(f"Volunteer {self.nama} menolak tugas {tugas.get_tugas_id()}.")

    def selesaikanTugas(self, tugas, riwayat_id, detail_bantuan):
        tugas.set_status("Selesai")
        # Composition: Tugas owns RiwayatBantuan
        riwayat = tugas.buat_riwayat(riwayat_id, detail_bantuan)
        print(f"Volunteer {self.nama} menyelesaikan tugas {tugas.get_tugas_id()}.")
        return riwayat

    def info(self):
        return "Volunteer"


class Admin(User):
    def __init__(self, user_id, nama, email, level_admin="Admin Utama", password="", no_telepon=""):
        super().__init__(user_id, nama, email, password, no_telepon)
        self.level_admin = level_admin

    # UML Methods
    def kelola_user(self):
        print(f"Admin {self.nama} mengelola data user.")
        return True

    def verifikasi_volunteer(self, volunteer):
        volunteer.set_status_aktif(True)
        print(f"Admin {self.nama} memverifikasi volunteer {volunteer.nama}.")
        return True

    def lihat_laporan(self):
        print(f"Admin {self.nama} menampilkan laporan.")
        return True

    def info(self):
        return "Admin"
