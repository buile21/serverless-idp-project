import React, { useState } from "react";
import {
  UploadCloud,
  LayoutDashboard,
  LogOut,
  Wallet,
  FileText,
  Tag,
  AlertCircle
} from "lucide-react";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import LandingPage from "./components/LandingPage";

function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [token, setToken] = useState(null);
  const [activeTab, setActiveTab] = useState("upload"); // 'upload' hoặc 'dashboard'

  // STATE CỦA TRANG UPLOAD
  const [files, setFiles] = useState([]);
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // THAY LINK API GET-UPLOAD-URL CỦA BẠN VÀO ĐÂY
  const API_UPLOAD =
    "https://xb9xtht5w1.execute-api.us-east-1.amazonaws.com/dev/get-upload-url";

  if (showLanding && !token) {
    return <LandingPage onGetStarted={() => setShowLanding(false)} />;
  }

  if (!token) {
    return <Login onLoginSuccess={(userToken) => setToken(userToken)} />;
  }

  // LOGIC UPLOAD HÀNG LOẠT (Giữ nguyên không đổi)
  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(selectedFiles);
  };

  const handleUpload = async () => {
    if (files.length === 0) {
      setStatus("Vui lòng chọn ít nhất một file hóa đơn/CCCD trước!");
      return;
    }
    setIsLoading(true);
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < files.length; i++) {
      const currentFile = files[i];
      setStatus(
        `Đang xử lý file ${i + 1}/${files.length}:\n${currentFile.name}...`,
      );
      try {
        const requestUrl = `${API_UPLOAD}?contentType=${encodeURIComponent(currentFile.type)}`;
        const response = await fetch(requestUrl, {
          method: "GET",
          headers: { Authorization: token },
        });
        if (!response.ok) throw new Error("Lỗi xác thực hoặc API Gateway");

        const rawData = await response.json();

        // ---- ĐOẠN CODE THÊM MỚI ĐỂ FIX LỖI: Lột vỏ API Gateway ----
        const data = rawData.body ? JSON.parse(rawData.body) : rawData;
        const uploadUrl = data.upload_url;

        if (!uploadUrl) {
          throw new Error("Không lấy được link Presigned URL từ Backend");
        }
        // -----------------------------------------------------------

        const uploadResponse = await fetch(uploadUrl, {
          method: "PUT",
          body: currentFile,
          headers: { "Content-Type": currentFile.type },
        });

        if (uploadResponse.ok) successCount++;
        else throw new Error("Lỗi đẩy file lên S3");
      } catch (error) {
        console.error(`Lỗi ở file ${currentFile.name}:`, error);
        failCount++;
      }
    }
    setStatus(
      `✅ Hoàn tất tải lên! Thành công: ${successCount} | Thất bại: ${failCount}.\nHệ thống AI đang bóc tách ngầm.`,
    );
    setIsLoading(false);
    setFiles([]);
  };

  // GIAO DIỆN UPLOAD
  const renderUploadForm = () => (
    <div className="flex flex-col items-center justify-center h-full">
      <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-100 w-full max-w-md">
        <div className="flex justify-center mb-4">
          <UploadCloud size={48} className="text-blue-500" />
        </div>
        <h2 className="text-2xl font-bold mb-2 text-center text-gray-800">
          Tải hóa đơn lên S3
        </h2>
        <p className="text-sm text-gray-500 mb-6 text-center">
          Hệ thống sẽ tự động bóc tách và chuẩn hóa
        </p>

        <div className="mb-6">
          <input
            type="file"
            multiple
            accept="image/jpeg, image/png, application/pdf"
            onChange={handleFileChange}
            className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
          />
          {files.length > 0 && (
            <div className="mt-4 p-3 bg-gray-50 rounded text-sm border border-gray-200">
              <p className="font-semibold text-gray-700 mb-1">
                Đã chọn {files.length} file:
              </p>
              <ul className="list-disc pl-5 text-gray-600 max-h-32 overflow-y-auto">
                {files.map((f, index) => (
                  <li key={index} className="truncate">
                    {f.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <button
          onClick={handleUpload}
          disabled={isLoading}
          className={`w-full text-white font-bold py-3 px-4 rounded transition duration-200 ${
            isLoading
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700 shadow-md"
          }`}
        >
          {isLoading ? "Đang tải lên..." : "Tải lên & Xử lý AI"}
        </button>

        {status && (
          <div
            className={`mt-6 p-4 rounded text-sm ${status.includes("❌") ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}
          >
            <p className="whitespace-pre-wrap font-medium">{status}</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-gray-100">
      {/* SIDEBAR BÊN TRÁI */}
      <div className="w-64 bg-white shadow-md flex flex-col justify-between border-r border-gray-200">
        <div>
          <div className="p-6">
            <h1 className="text-2xl font-black text-blue-700 tracking-tight">
              IDP<span className="text-orange-500">Cloud</span>
            </h1>
            <p className="text-xs text-gray-400 mt-1 uppercase font-semibold">
              Workspace Admin
            </p>
          </div>
          <nav className="mt-4 space-y-2 px-4">
            <button
              onClick={() => setActiveTab("upload")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === "upload"
                  ? "bg-blue-50 text-blue-700 font-semibold"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <UploadCloud size={20} />
              <span>Tải lên dữ liệu</span>
            </button>
            <button
              onClick={() => setActiveTab("budget")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === "budget"
                  ? "bg-blue-50 text-blue-700 font-semibold"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <Wallet size={20} />
              <span>Thống kê ngân sách</span>
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === "history"
                  ? "bg-blue-50 text-blue-700 font-semibold"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <FileText size={20} />
              <span>Lịch sử hóa đơn</span>
            </button>
            <button
              onClick={() => setActiveTab("categories")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === "categories"
                  ? "bg-blue-50 text-blue-700 font-semibold"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <Tag size={20} />
              <span>Quản lý danh mục</span>
            </button>
            <button
              onClick={() => setActiveTab("unpaid")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === "unpaid"
                  ? "bg-red-50 text-red-700 font-semibold"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <AlertCircle size={20} />
              <span>Công nợ chưa thanh toán</span>
            </button>
          </nav>
        </div>

        {/* NÚT ĐĂNG XUẤT NẰM Ở ĐÁY SIDEBAR */}
        <div className="p-4 border-t border-gray-100">
          <button
            onClick={() => setToken(null)}
            className="w-full flex items-center justify-center space-x-2 px-4 py-2 text-sm text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
          >
            <LogOut size={16} />
            <span className="font-medium">Đăng xuất</span>
          </button>
        </div>
      </div>

      {/* KHU VỰC NỘI DUNG BÊN PHẢI */}
      <div className="flex-1 overflow-y-auto p-8">
        {activeTab === "upload" ? (
          renderUploadForm()
        ) : (
          <Dashboard token={token} activeTab={activeTab} />
        )}
      </div>
    </div>
  );
}

export default App;
