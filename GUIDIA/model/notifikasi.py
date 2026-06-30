from datetime import datetime

class Notifikasi:
    def __init__(self, notif_id, pesan, waktu=None):
        self.__notif_id = notif_id
        self.__pesan = pesan
        self.__waktu = waktu if waktu else datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Getters
    def get_notif_id(self):
        return self.__notif_id

    def get_pesan(self):
        return self.__pesan

    def get_waktu(self):
        return self.__waktu

    # Setters
    def set_pesan(self, pesan):
        self.__pesan = pesan

    def kirim_notifikasi(self):
        print(f"[{self.__waktu}] Notifikasi Kirim | ID: {self.__notif_id} | Pesan: {self.__pesan}")
        return True
