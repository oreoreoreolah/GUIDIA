from models.product import produk
from services.produk_manager import ProdukManager
from storage.product_storage import ProductStorage

# inisialisasi penyimpanan dan manajer produk
storage = ProductStorage('data_product.json')
manager = ProdukManager(storage)

while True:
    print("\n=== Aplikasi Manajemen Produk ===")
    print("1. Tambah Produk")
    print("2. Tampilkan Produk")
    print("3. Ubah Produk")
    print("4. Hapus Produk")
    print("5. Keluar")

    pilihan = input("Pilih opsi (1-5): ")

try:
    if pilihan == '1':
        id_produk = input("ID Produk: ")
        nama = input("Nama Produk: ")
        harga = int(input("Harga Produk: "))
        stok = int(input("Stok Produk: "))

        produk_baru = produk(id_produk, nama, harga, stok)
        manager.tambah_product(produk_baru)
        print("Produk berhasil ditambahkan.")
    
    elif pilihan == '2':
        daftar_product = manager.tampilkan_product()
        if not daftar_product:
            print("Tidak ada produk yang tersedia.")
        else:
            for product in daftar_product:
                print(product.tampilkan_info())
    
    elif pilihan == '3':
        id_produk = input("ID Produk yang ingin diubah: ")
        nama_baru = input("Nama Produk baru (biarkan kosong jika tidak ingin mengubah): ")
        harga_baru = input("Harga Produk baru (biarkan kosong jika tidak ingin mengubah): ")
        stok_baru = input("Stok Produk baru (biarkan kosong jika tidak ingin mengubah): ")

        manager.ubah_product(id_produk, nama_baru or None, int(harga_baru) if harga_baru else None, int(stok_baru) if stok_baru else None)
        print("Produk berhasil diubah.")
    
    elif pilihan == '4':
        id_produk = input("ID Produk yang ingin dihapus: ")
        manager.hapus_product(id_produk)
        print("Produk berhasil dihapus.")
    
    elif pilihan == '5':
        print("Terima kasih telah menggunakan aplikasi. Sampai jumpa!")
        break
    
    else:
        print("Opsi tidak valid. Silakan pilih antara 1-5.")