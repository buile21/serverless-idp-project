import React, { useState, useEffect } from "react";
import { Plus, Trash2, Tag } from "lucide-react";

export default function CategoryManager({ token, categories, setCategories, API_CATEGORIES }) {
  const [newCategory, setNewCategory] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleAddCategory = async () => {
    if (!newCategory.trim()) return;
    
    // Kiểm tra trùng lặp
    if (categories.includes(newCategory.trim())) {
      alert("Danh mục này đã tồn tại!");
      return;
    }

    const updatedCategories = [...categories, newCategory.trim()];
    await saveCategories(updatedCategories);
    setNewCategory("");
  };

  const handleDeleteCategory = async (catToDelete) => {
    if (!window.confirm(`Bạn có chắc muốn xóa danh mục "${catToDelete}"? Các hóa đơn cũ mang danh mục này sẽ giữ nguyên.`)) return;
    
    const updatedCategories = categories.filter(c => c !== catToDelete);
    await saveCategories(updatedCategories);
  };

  const saveCategories = async (updatedCategories) => {
    setIsLoading(true);
    try {
      const response = await fetch(API_CATEGORIES, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: token,
        },
        body: JSON.stringify({ categories: updatedCategories }),
      });

      if (response.ok) {
        setCategories(updatedCategories);
      } else {
        alert("Lỗi khi lưu danh mục!");
      }
    } catch (err) {
      console.error(err);
      alert("Lỗi kết nối khi lưu danh mục");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 h-full">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-blue-100 rounded-lg text-blue-600">
          <Tag className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-800">Quản lý Danh mục</h2>
          <p className="text-gray-500 text-sm">Tạo và chỉnh sửa các danh mục chi tiêu của riêng bạn</p>
        </div>
      </div>

      <div className="flex gap-2 mb-8">
        <input
          type="text"
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          placeholder="Nhập tên danh mục mới (Vd: Xăng xe)"
          className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          onKeyPress={(e) => e.key === "Enter" && handleAddCategory()}
        />
        <button
          onClick={handleAddCategory}
          disabled={isLoading}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 flex items-center gap-2"
        >
          <Plus className="w-5 h-5" /> Thêm
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat, idx) => (
          <div key={idx} className="flex justify-between items-center bg-gray-50 px-4 py-3 rounded-lg border border-gray-100">
            <span className="font-medium text-gray-700">{cat}</span>
            <button
              onClick={() => handleDeleteCategory(cat)}
              className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded"
              title="Xóa danh mục"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        ))}
      </div>
      
      {categories.length === 0 && (
        <div className="text-center text-gray-500 py-10">
          Chưa có danh mục nào. Hãy thêm danh mục đầu tiên của bạn!
        </div>
      )}
    </div>
  );
}
