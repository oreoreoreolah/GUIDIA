# kelas produk
class produk:
    def __init__ (self, id_produk, nama, harga, stok):
        self.id_produk = id_produk
        self.nama = nama
        self.harga = harga
        self.stok = stok
    
    def to_dict(self): #ubah object ke dalam bentuk JSON (kalau mau save atau simpen data)
        return {
            'id_produk': self.id_produk,
            'nama': self.nama,
            'harga': self.harga,
            'stok': self.stok
        }
    
    @staticmethod
    def from_dict(data): #ubah data JSON ke dalam bentuk object (kalau mau load data)
        return produk(
            data['id_produk'],
            data['nama'],
            data['harga'],
            data['stok']
        )
    
    def tampilkan_info(self):
        return f"ID: {self.id_produk} | Nama: {self.nama} | Harga: Rp{self.harga} | Stok: {self.stok}"