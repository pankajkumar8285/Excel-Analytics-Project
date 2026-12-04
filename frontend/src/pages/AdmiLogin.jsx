
import { useContext, useState } from "react";
import { motion } from "framer-motion";
import { assets } from "../assets/assets";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../context/AppContext";
import axios from "axios";
import { toast } from "react-toastify";

export const AdminLogin = () => {
  const navigate = useNavigate();
  const { backendUrl, getAdminData } = useContext(AppContext);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmitHandler = async (e) => {
    e.preventDefault();

    if (loading) return;

    setLoading(true);

    try {
      axios.defaults.withCredentials = true;

      const { data } = await axios.post(
        `${backendUrl}/api/v1/admin/login`,
        {
          email: email.trim().toLowerCase(),
          password,
        }
      );

      if (!data.success) {
        toast.error(data.message || "Admin login failed");
        return;
      }

      await getAdminData();

      toast.success("Welcome Admin!");

      navigate("/admin-dashboard", { replace: true });

    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Something went wrong. Please try again."
      );

      console.error("Admin Login Error:", error);

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex items-center justify-center min-h-screen bg-gradient-to-br from-[#020617] via-[#0f172a] to-[#020617] px-4 overflow-hidden">

   
      <div className="absolute w-[400px] h-[400px] bg-purple-600/20 blur-[120px] rounded-full top-[-100px] left-[-100px]" />

      <div className="absolute w-[300px] h-[300px] bg-cyan-500/20 blur-[120px] rounded-full bottom-[-100px] right-[-100px]" />

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="bg-[#0f172a]/70 backdrop-blur-2xl border border-white/10 shadow-[0_0_40px_rgba(0,0,0,0.6)] rounded-2xl w-full max-w-[400px] text-white overflow-hidden relative"
      >

     
        <div className="py-3 text-center border-b border-white/10">
          <h3 className="text-lg font-semibold text-white">
            Admin Portal
          </h3>

          <p className="text-xs text-gray-400 mt-1">
            Secure Administrator Authentication
          </p>
        </div>

        <div className="p-8">

          {/* Logo */}
          <div className="flex justify-center mb-6">
            <img
              onClick={() => navigate("/")}
              src="/dropbox.png"
              alt="Logo"
              className="w-14 cursor-pointer hover:scale-110 hover:drop-shadow-[0_0_20px_#22d3ee] transition"
            />
          </div>

          <h2 className="text-2xl font-bold text-center mb-2">
            Welcome Back, Admin
          </h2>

          <p className="text-gray-400 text-center text-sm mb-6">
            Login to access your admin dashboard.
          </p>

         
          <form onSubmit={onSubmitHandler}>

            <Input
              icon={assets.mail_icon}
              placeholder="Admin Email"
              type="email"
              value={email}
              setValue={setEmail}
            />

            <Input
              icon={assets.lock_icon}
              placeholder="Password"
              type="password"
              value={password}
              setValue={setPassword}
            />

      
            <p
              onClick={() => navigate("/reset-password")}
              className="text-gray-400 text-right text-sm mb-5 cursor-pointer hover:text-cyan-400 transition"
            >
              Forgot password?
            </p>

           
            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: loading ? 1 : 1.05 }}
              whileTap={{ scale: loading ? 1 : 0.95 }}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 text-white font-semibold shadow-lg hover:shadow-cyan-500/30 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? "Authenticating..." : "Admin Login"}
            </motion.button>

          </form>

     
          <p className="text-center text-xs text-gray-500 mt-6">
            Don't have admin access?{" "}
            <span
              onClick={() => navigate("/login")}
              className="cursor-pointer underline hover:text-white transition"
            >
              User Login
            </span>
          </p>

        
          <p className="text-center text-[11px] text-gray-600 mt-5">
            Protected Admin Access · Authorized Personnel Only
          </p>

        </div>
      </motion.div>
    </div>
  );
};



const Input = ({
  icon,
  placeholder,
  value,
  setValue,
  type = "text",
}) => (
  <div className="mb-4 flex items-center gap-3 w-full px-5 py-2.5 rounded-full bg-white/5 border border-white/10 focus-within:border-cyan-400 focus-within:bg-white/10 transition">

    <img
      src={icon}
      alt=""
      className="w-5 h-5 object-contain"
    />

    <input
      value={value}
      onChange={(e) => setValue(e.target.value)}
      type={type}
      placeholder={placeholder}
      className="bg-transparent outline-none w-full text-white placeholder-gray-400"
      required
    />

  </div>
);
