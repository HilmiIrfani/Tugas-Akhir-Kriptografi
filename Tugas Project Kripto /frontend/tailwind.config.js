/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      boxShadow: {
        soft: "0 10px 30px rgba(0,0,0,0.10)"
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem'
      }
    },
  },
  plugins: [],
};
