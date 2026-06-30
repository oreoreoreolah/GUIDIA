# ==========================================
# PILAR 3: EXCEPTION (Kustom Exception)
# ==========================================
# File ini mendefinisikan kelas exception kustom yang mewakili 
# error spesifik pada sistem GUIDIA. Menggunakan custom exception 
# mempermudah debugging dan memisahkan logika error handling 
# dari logika utama aplikasi.

class GuidiaException(Exception):
    """Base Exception untuk aplikasi GUIDIA"""
    pass


class ValidationException(GuidiaException):
    """Exception yang dilemparkan ketika validasi input gagal"""
    def __init__(self, message="Validasi input gagal"):
        self.message = message
        super().__init__(self.message)


class RequestNotFoundException(GuidiaException):
    """Exception yang dilemparkan ketika request bantuan tidak ditemukan"""
    def __init__(self, request_id):
        self.request_id = request_id
        self.message = f"Request bantuan dengan ID {request_id} tidak ditemukan"
        super().__init__(self.message)
