import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
  headers: { "X-ResumeIQ": "1" },
  timeout: 15000,
});
api.interceptors.response.use(
  (r) => r.data.data,
  (e) => {
    if (e.response?.status === 401 && e.config.url === "/profile")
      window.dispatchEvent(new Event("expired"));
    return Promise.reject(
      new Error(
        e.response?.data?.error?.message ||
          "Cannot reach ResumeIQ. Check your connection and retry.",
      ),
    );
  },
);
