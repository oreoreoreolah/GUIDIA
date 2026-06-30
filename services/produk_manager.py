# di sini CRUD untuk produk

class ProdukManager:
    def __init__(self, storage):
        self.storage = storage
        self.daftar_product = self.storage.load()
    
    def tambah_product(self, product):
        if product.id_produk == '' or product.nama == '':
            raise ValueError("Data produk tidak valid. Pastikan semua field terisi dengan benar.")
        
        # validasi id produk harus unik
        for item in self.daftar_product:
            if item.id_produk == product.id_produk:
                raise ValueError("ID produk sudah ada. Gunakan ID yang berbeda.")
        
        # jika validasi berhasil, tambahkan produk ke daftar dan simpan ke file
        self.daftar_product.append(product)
        self.storage

    def tampilkan_product(self):
        return self.daftar_product
    
    def ubah_product(self, id_produk, nama=None, harga=None, stok=None):
        for product in self.daftar_product:
            if product.id_produk == id_produk:
                product.nama = nama_baru
                product.harga = harga_baru
                product.stok = stok_baru
                self.storage.simpan(self.daftar_product)
                return
        
        raise ValueError("Produk dengan ID tersebut tidak ditemukan.")
    
    def hapus_product(self, id_produk):
        for product in self.daftar_product:
            if product.id_produk == id_produk:
                self.daftar_product.remove(product)
                self.storage.simpan(self.daftar_product)
                return
        
        raise ValueError("Produk dengan ID tersebut tidak ditemukan.")