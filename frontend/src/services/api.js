import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
  headers: { "X-ResumeIQ": "1" },
  timeout: 75000,
});
api.interceptors.response.use(
  (r) => (r.config.responseType === "blob" ? r.data : r.data.data),
  (e) => {
    if (e.response?.status === 401 && !e.config.url.startsWith("/auth/"))
      window.dispatchEvent(new Event("expired"));
    return Promise.reject(
      new Error(
        e.response?.data?.error?.message ||
          "Cannot reach ResumeIQ. Check your connection and retry.",
      ),
    );
  },
);
