from model.custom_exceptions import ValidationException

# =========================================================================
# PILAR 1: VALIDASI INPUT & PILAR 4: STATIC METHOD
# =========================================================================
# 1. Validasi Input:
#    Memastikan data yang masuk ke sistem memenuhi syarat keabsahan sebelum
#    diproses lebih lanjut, guna menghindari inkonsistensi data atau error.
# 
# 2. Static Method (@staticmethod):
#    Method yang tidak memerlukan akses ke state object (self) maupun class (cls).
#    Static method bertindak seperti fungsi biasa namun dikelompokkan dalam
#    kelas untuk kerapian struktur kode (utility class).
# =========================================================================

class Validator:

    @staticmethod
    def validasi_nama(nama):
        """Memvalidasi bahwa nama tidak kosong"""
        if nama.strip() == "":
            raise ValidationException("Nama tidak boleh kosong")

    @staticmethod
    def validasi_email(email):
        """Memvalidasi format email (harus mengandung '@')"""
        if "@" not in email:
            raise ValidationException("Email tidak valid")

    @staticmethod
    def validasi_judul(judul):
        """Memvalidasi bahwa judul request bantuan tidak kosong"""
        if judul.strip() == "":
            raise ValidationException("Judul tidak boleh kosong")
