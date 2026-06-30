class RiwayatBantuan:
    def __init__(self, riwayat_id, tanggal, detail_bantuan):
        self.riwayatId = riwayat_id
        self.tanggal = tanggal
        self.detailBantuan = detail_bantuan

    def simpanRiwayat(self):
        print(f"Riwayat {self.riwayatId} berhasil disimpan.")
        return True

    def tampilkanRiwayat(self):
        return f"Riwayat ID: {self.riwayatId} | Tanggal: {self.tanggal} | Detail Bantuan: {self.detailBantuan}"
