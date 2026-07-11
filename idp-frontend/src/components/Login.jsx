import React, { useState } from "react";
import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserAttribute,
} from "amazon-cognito-identity-js";
import { userPool } from "../cognitoConfig";

export default function Login({ onLoginSuccess }) {
  // login | register | verify | newPassword
  const [authMode, setAuthMode] = useState("login");

  // States dùng chung
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // States cho Đăng ký & Đổi mật khẩu
  const [name, setName] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [cognitoUserObj, setCognitoUserObj] = useState(null);

  // 1. LUỒNG ĐĂNG NHẬP (LOGIN)
  const handleLoginSubmit = (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError("Vui lòng nhập đầy đủ tài khoản và mật khẩu!");
      return;
    }

    setIsLoading(true);
    setError("");
    setSuccessMsg("");

    const authenticationData = { Username: username, Password: password };
    const authenticationDetails = new AuthenticationDetails(authenticationData);
    const userData = { Username: username, Pool: userPool };
    const cognitoUser = new CognitoUser(userData);

    cognitoUser.authenticateUser(authenticationDetails, {
      onSuccess: (result) => {
        setIsLoading(false);
        const idToken = result.getIdToken().getJwtToken();
        onLoginSuccess(idToken);
      },
      onFailure: (err) => {
        setIsLoading(false);
        console.error(err);
        if (err.code === "UserNotConfirmedException") {
          setError("Tài khoản chưa được xác thực. Vui lòng nhập mã OTP.");
          setAuthMode("verify");
        } else {
          setError(err.message || "Đăng nhập thất bại, vui lòng kiểm tra lại!");
        }
      },
      newPasswordRequired: (userAttributes, requiredAttributes) => {
        setIsLoading(false);
        setAuthMode("newPassword");
        setCognitoUserObj(cognitoUser);
      },
    });
  };

  // 2. LUỒNG ĐỔI MẬT KHẨU LẦN ĐẦU (DO ADMIN TẠO)
  const handleNewPasswordSubmit = (e) => {
    e.preventDefault();
    if (!password || !name) {
      setError("Vui lòng nhập đầy đủ Họ tên và Mật khẩu mới!");
      return;
    }

    setIsLoading(true);
    setError("");

    const requiredAttributes = { name: name };

    cognitoUserObj.completeNewPasswordChallenge(
      password, // Dùng chung state password cho mật khẩu mới
      requiredAttributes,
      {
        onSuccess: (result) => {
          setIsLoading(false);
          const idToken = result.getIdToken().getJwtToken();
          onLoginSuccess(idToken);
        },
        onFailure: (err) => {
          setIsLoading(false);
          setError("Đổi mật khẩu thất bại: " + err.message);
        },
      }
    );
  };

  // 3. LUỒNG ĐĂNG KÝ (REGISTER)
  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    if (!username || !password || !name) {
      setError("Vui lòng điền đầy đủ thông tin!");
      return;
    }

    setIsLoading(true);
    setError("");
    setSuccessMsg("");

    const attributeList = [
      new CognitoUserAttribute({ Name: "email", Value: username }),
      new CognitoUserAttribute({ Name: "name", Value: name }),
    ];

    userPool.signUp(username, password, attributeList, null, (err, result) => {
      setIsLoading(false);
      if (err) {
        setError(err.message || "Đăng ký thất bại!");
        return;
      }
      setSuccessMsg("Đăng ký thành công! Vui lòng kiểm tra email để lấy mã OTP.");
      setAuthMode("verify"); // Chuyển sang màn hình nhập OTP
    });
  };

  // 4. LUỒNG XÁC THỰC OTP (VERIFY)
  const handleVerifySubmit = (e) => {
    e.preventDefault();
    if (!username || !verificationCode) {
      setError("Vui lòng nhập Email và mã OTP!");
      return;
    }

    setIsLoading(true);
    setError("");

    const userData = { Username: username, Pool: userPool };
    const cognitoUser = new CognitoUser(userData);

    cognitoUser.confirmRegistration(verificationCode, true, (err, result) => {
      setIsLoading(false);
      if (err) {
        setError(err.message || "Xác thực thất bại!");
        return;
      }
      setSuccessMsg("Xác thực thành công! Bạn đã có thể đăng nhập.");
      setAuthMode("login");
      setPassword(""); // Xóa password để người dùng nhập lại cho an toàn
    });
  };

  // HÀM RENDER GIAO DIỆN THEO authMode
  const renderForm = () => {
    if (authMode === "newPassword") {
      return (
        <form onSubmit={handleNewPasswordSubmit} className="space-y-4">
          <p className="text-center text-orange-600 mb-4 text-sm font-medium">
            Đây là lần đăng nhập đầu tiên. Vui lòng bổ sung thông tin!
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700">Họ và tên</label>
            <input
              type="text"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Mật khẩu mới</label>
            <input
              type="password"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-orange-600 hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 disabled:bg-orange-300"
          >
            {isLoading ? "Đang cập nhật..." : "Xác nhận thông tin"}
          </button>
        </form>
      );
    }

    if (authMode === "register") {
      return (
        <form onSubmit={handleRegisterSubmit} className="space-y-4">
          <p className="text-center text-gray-500 mb-6 text-sm">Tạo tài khoản mới</p>
          <div>
            <label className="block text-sm font-medium text-gray-700">Họ và tên</label>
            <input
              type="text"
              placeholder="VD: Nguyễn Văn A"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              placeholder="Nhập email của bạn"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Mật khẩu</label>
            <input
              type="password"
              placeholder="Chữ hoa, thường, số và ký tự đặc biệt"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:bg-green-300"
          >
            {isLoading ? "Đang xử lý..." : "Đăng ký ngay"}
          </button>
          <div className="text-center mt-4">
            <span className="text-sm text-gray-600">Đã có tài khoản? </span>
            <button
              type="button"
              onClick={() => { setAuthMode("login"); setError(""); setSuccessMsg(""); }}
              className="text-sm text-blue-600 hover:underline"
            >
              Đăng nhập
            </button>
          </div>
        </form>
      );
    }

    if (authMode === "verify") {
      return (
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <p className="text-center text-gray-500 mb-6 text-sm">
            Nhập mã OTP gồm 6 chữ số đã được gửi đến Email của bạn.
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Mã OTP</label>
            <input
              type="text"
              placeholder="123456"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-300"
          >
            {isLoading ? "Đang xác thực..." : "Xác thực Email"}
          </button>
          <div className="text-center mt-4">
            <button
              type="button"
              onClick={() => { setAuthMode("login"); setError(""); setSuccessMsg(""); }}
              className="text-sm text-blue-600 hover:underline"
            >
              Quay lại Đăng nhập
            </button>
          </div>
        </form>
      );
    }

    // Default: login
    return (
      <form onSubmit={handleLoginSubmit} className="space-y-4">
        <p className="text-center text-gray-500 mb-6 text-sm">
          Vui lòng đăng nhập để sử dụng dịch vụ
        </p>
        <div>
          <label className="block text-sm font-medium text-gray-700">Tài khoản (Email)</label>
          <input
            type="text"
            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Mật khẩu</label>
          <input
            type="password"
            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-300"
        >
          {isLoading ? "Đang xác thực..." : "Đăng nhập"}
        </button>
        <div className="text-center mt-4">
          <span className="text-sm text-gray-600">Chưa có tài khoản? </span>
          <button
            type="button"
            onClick={() => { setAuthMode("register"); setError(""); setSuccessMsg(""); }}
            className="text-sm text-blue-600 hover:underline font-medium"
          >
            Đăng ký ngay
          </button>
        </div>
      </form>
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-md p-8">
        <h2 className="text-2xl font-bold text-center text-blue-600 mb-6">
          Hệ thống IDP Serverless
        </h2>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded mb-4 text-sm text-center">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded mb-4 text-sm text-center">
            {successMsg}
          </div>
        )}

        {renderForm()}
      </div>
    </div>
  );
}
