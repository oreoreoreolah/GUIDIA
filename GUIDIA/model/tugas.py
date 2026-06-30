from datetime import datetime
from model.rating import Rating
from model.riwayat_bantuan import RiwayatBantuan

class Tugas:
    def __init__(self, tugas_id, request_bantuan=None):
        self.__tugasId = tugas_id
        self.__tanggalMulai = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        self.__tanggalSelesai = None
        self.__status = "Menunggu"

        # ASSOCIATION: Tugas berhubungan dengan RequestBantuan
        self.request_bantuan = request_bantuan

        # COMPOSITION: Tugas memiliki hubungan komposisi dengan Rating dan RiwayatBantuan
        # Objek Rating dan RiwayatBantuan dibuat di dalam Tugas dan hidup/mati bersamanya.
        self.__rating = None
        self.__riwayat = None

    # Getters
    def get_tugas_id(self):
        return self.__tugasId

    def get_tanggal_mulai(self):
        return self.__tanggalMulai

    def get_tanggal_selesai(self):
        return self.__tanggalSelesai

    def get_status(self):
        return self.__status

    def get_rating(self):
        return self.__rating

    def get_riwayat(self):
        return self.__riwayat

    # Setters / Modifiers
    def set_status(self, status):
        self.__status = status
        if status == "Selesai":
            self.__tanggalSelesai = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # COMPOSITION MANAGEMENT: Creating internal composition objects
    def buat_rating(self, rating_id, nilai, komentar):
        self.__rating = Rating(rating_id, nilai, komentar)
        return self.__rating

    def buat_riwayat(self, riwayat_id, detail_bantuan):
        self.__riwayat = RiwayatBantuan(
            riwayat_id=riwayat_id,
            tanggal=self.__tanggalSelesai if self.__tanggalSelesai else datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            detail_bantuan=detail_bantuan
        )
        return self.__riwayat

    # UML Method: + method(type): type
    def method(self, arg_type):
        return f"Tugas {self.__tugasId} | Status: {self.__status} | Type: {arg_type}"
