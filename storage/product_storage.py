# simpan data class product ke file json dan membaca data dari file json jg

import json
import os

from models.product import produk

class ProductStorage:
    def __init__(self, nama_file):
        self.nama_file = nama_file
    
    def simpan(self, daftar_product):
        data = []

        for product in daftar_product:
            data.append(product.to_dict())
        
        with open(self.nama_file, 'w') as file:
            json.dump(data, file, indent=4)

    # membaca data dari file json dan mengubahnya ke dalam bentuk object produk        
    def load(self):
        if not os.path.exists(self.nama_file):
            return []

        with open(self.nama_file, 'r') as file:
            data = json.load(file)

            daftar_product = []

            for item in data:
                daftar_product.append(produk.from_dict(item))

            return daftar_product