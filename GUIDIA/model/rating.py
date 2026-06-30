# =========================================================================
# PILAR 4: STATIC METHOD & ENTITY CLASS
# =========================================================================
# File ini mendefinisikan kelas Rating. Kelas ini memodelkan data Rating
# dengan atribut privat sesuai class diagram, serta memiliki static method
# untuk kalkulasi rata-rata rating.
# =========================================================================

class Rating:
    def __init__(self, rating_id=None, nilai=0, komentar=""):
        self.__ratingId = rating_id
        self.__nilai = nilai
        self.__komentar = komentar

    # Getters
    def get_rating_id(self):
        return self.__ratingId

    def get_nilai(self):
        return self.__nilai

    def get_komentar(self):
        return self.__komentar

    # Setters
    def set_nilai(self, nilai):
        self.__nilai = nilai

    def set_komentar(self, komentar):
        self.__komentar = komentar

    # UML Method: - beriRating() (Private)
    def __beriRating(self, nilai, komentar):
        self.__nilai = nilai
        self.__komentar = komentar
        print(f"Rating {self.__ratingId} diperbarui secara private dengan nilai: {self.__nilai}")
        return True

    # Helper method publik untuk memanggil method private beriRating
    def panggil_beri_rating(self, nilai, komentar):
        return self.__beriRating(nilai, komentar)

    @staticmethod
    def hitung_rata_rata(data_rating):
        """Menghitung nilai rata-rata rating (Static Method)"""
        if len(data_rating) == 0:
            return 0

        return sum(data_rating) / len(data_rating)
