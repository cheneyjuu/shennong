/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{tsx,ts,jsx,js}'],
  // Taro 小程序无 hover/focus 状态，禁用以减小产物
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        // 与设计稿 token 一致——盘古政务蓝主色
        primary: {
          DEFAULT: '#1B4F9C',
          dark: '#143C78',
          light: '#3A6FBF',
          bg: '#E8F0FB'
        },
        success: { DEFAULT: '#2E9E5B', bg: '#E8F6EE' },
        danger: { DEFAULT: '#D14343', bg: '#FCEAEA' },
        warning: { DEFAULT: '#E8893D', bg: '#FDF1E6' },
        // 角色色（工作端 Tab 高亮 + 徽章）
        role: {
          grid: '#1B4F9C',
          volunteer: '#E8893D',
          owner: '#2E9E5B'
        },
        neutral: {
          900: '#2C3440',
          700: '#5A6677',
          500: '#97A3B5',
          200: '#E5E9EF',
          50: '#F7F9FC'
        }
      },
      fontFamily: {
        sans: ['PingFang SC', 'HarmonyOS Sans', 'system-ui', 'sans-serif']
      },
      borderRadius: { card: '12rpx', btn: '8rpx' }
    }
  },
  plugins: []
}
