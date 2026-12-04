
import React from "react";
import { FaPhone } from "react-icons/fa6";
import { MdEmail } from "react-icons/md";
import { IoLocationSharp } from "react-icons/io5";

const Contact = () => {
  const contactDetails = [
    {
      icon: <FaPhone />,
      title: "Phone Number",
      value: "+91 9465837676",
      link: "tel:+919465837676",
    },
    {
      icon: <MdEmail />,
      title: "Email Address",
      value: "gangwarsatya09876@gmail.com",
      link: "mailto:gangwarsatya09876@gmail.com",
    },
    {
      icon: <IoLocationSharp />,
      title: "Our Location",
      value: "1/35, Azad Nagar, Satellite, Bareilly, Uttar Pradesh, India - 243005",
      link: "https://www.google.com/maps/search/?api=1&query=1%2F35%2C+Azad+Nagar%2C+Satellite%2C+Bareilly%2C+Uttar+Pradesh+243005",
    },
  ];

  return (
    <section className="min-h-screen w-full bg-gray-100 flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-6xl min-h-[600px] grid grid-cols-1 md:grid-cols-2 overflow-hidden rounded-2xl bg-white shadow-2xl">

        {/* Left Section */}
        <div className="relative flex flex-col justify-center items-center text-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-700 text-white px-6 py-16 md:px-10">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_top_right,_white,_transparent_50%)]" />

          <div className="relative z-10">
            <p className="text-sm uppercase tracking-[5px] text-gray-300 mb-5">
              Contact Us
            </p>

            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold leading-tight">
              Get in
              <span className="block text-indigo-400">
                Touch With Us
              </span>
            </h1>

            <p className="mt-6 max-w-md mx-auto text-gray-300 text-base md:text-lg leading-relaxed">
              Have a question or need assistance? We'd love to hear from you.
              Reach out to us using the contact details.
            </p>

            <div className="mt-10 w-20 h-1 bg-indigo-400 mx-auto rounded-full" />
          </div>
        </div>

        {/* Right Section */}
        <div className="flex flex-col justify-center px-6 py-12 sm:px-10 md:px-12">
          <h2 className="text-3xl font-bold text-gray-800 mb-3">
            Contact Information
          </h2>

          <p className="text-gray-500 mb-8">
            Choose your preferred way to get in touch.
          </p>

          <div className="space-y-6">
            {contactDetails.map((item, index) => (
              <div
                key={index}
                className="flex items-center gap-5 p-5 rounded-xl border border-gray-200 hover:border-indigo-400 hover:shadow-lg transition-all duration-300"
              >
                <div className="flex-shrink-0 w-14 h-14 flex items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 text-3xl">
                  {item.icon}
                </div>

                <div className="min-w-0">
                  <h3 className="text-lg font-semibold text-gray-800">
                    {item.title}
                  </h3>

                  <a
                    href={item.link}
                    target={item.title === "Our Location" ? "_blank" : undefined}
                    rel={item.title === "Our Location" ? "noopener noreferrer" : undefined}
                    className="text-sm sm:text-base text-gray-500 hover:text-indigo-600 transition-colors break-words"
                  >
                    {item.value}
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-xl bg-indigo-50 p-5">
            <p className="text-gray-700 font-medium">
              We're here to help!
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Feel free to call or email us for any queries.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
