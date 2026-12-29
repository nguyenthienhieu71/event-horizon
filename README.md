# Chân Trời Sự Kiện

Game lái tàu quanh một hố đen. Càng bay sát càng nhiều điểm, nhưng thời gian ở nhà trôi càng nhanh. Nhớ về trước khi không còn ai đợi.

**[Chơi ngay](https://nguyenthienhieu71.github.io/chan-troi-su-kien/)** · Máy tính và điện thoại · Tiếng Việt và English

![Tàu bay sát trên đĩa lửa, bên trái là bóng của hố đen](docs/1.jpg)

## Cách chơi

- **Lái** bằng chuột, phím mũi tên, hoặc kéo ngón tay. Bên trái là hố đen, và nó luôn kéo bạn vào.
- **Nhặt** những viên sáng xanh và vàng. Càng sát, mỗi viên càng đáng giá.
- **Tránh** thiên thạch và những cột lửa phun lên từ đĩa. Lướt sát qua mà không chạm thì được thưởng.
- **Bứt ra** bằng nút chuột, phím cách, hoặc nút trên màn hình, khi lỡ xuống quá sâu.
- **Về nhà** qua cánh cổng mở ra sau mỗi 26 giây. Chưa về thì điểm chưa phải là của bạn. Ở lại thêm được nhiều hơn, nhưng nhà chỉ đợi 70 năm.

![Cổng về nhà mở ra phía trước](docs/2.jpg)

## Hình ảnh làm thế nào

Không có ảnh chụp hay mô hình tải sẵn nào. Với mỗi điểm ảnh, card đồ họa đi ngược theo một tia sáng qua không gian cong quanh hố đen (nghiệm Schwarzschild). Vì vậy bạn thấy phía sau của đĩa lửa vòng lên trên bóng đen, và một bên đĩa sáng hơn vì khí ở đó đang lao về phía bạn. Tàu và thiên thạch được nặn bằng mã, và ánh đĩa lửa hắt lên chúng được tính từ chính cái đĩa ấy. Máy yếu thì độ nét của bầu trời tự giảm để game vẫn mượt.

| Tệp | Việc |
|---|---|
| `src/game.ts` | Luật chơi, tách hẳn khỏi phần vẽ, bước thời gian cố định |
| `src/game.test.ts` | Có một phi công tự động bay 40 ván khác nhau để chắc rằng game chơi được |
| `src/glsl.ts` | Đường đi của ánh sáng, đĩa lửa, vật liệu |
| `src/shapes.ts` | Nặn tàu, thiên thạch, cánh cổng |
| `src/view.ts` | Camera, hạt, ánh sáng loang, tự chỉnh chất lượng |
| `src/sound.ts` | Nhạc và tiếng động, tạo ngay trong trình duyệt |

Thêm `?demo` vào cuối địa chỉ để xem phi công tự động chơi.

## Chỗ nào chưa thật

- Ánh sáng cong theo công thức thật, nhưng hố đen này không quay. Muốn thời gian chậm tới mức vài phút bằng mấy chục năm thì ngoài đời cần một hố đen quay cực nhanh, và phải ở cực sát chân trời. Đường cong thời gian trong game là do tôi chọn cho kịch tính.
- Tàu, thiên thạch và cánh cổng được vẽ thẳng, không bị bẻ cong như bầu trời.
- Quỹ đạo tròn ổn định gần nhất quanh hố đen không quay ở 3 lần bán kính. Trong game đĩa lửa bắt đầu từ khoảng 1,9 lần cho dễ nhìn, và tàu bay được ở đó nhờ động cơ.
- Các lá thư từ nhà là hư cấu.

## Chạy trên máy

```bash
npm install
npm run dev      # mở http://localhost:5173
npm test
npm run build    # ra thư mục dist, chỉ gồm tệp tĩnh
```

Cần Node 22.18 trở lên. Mỗi lần đẩy lên `main`, GitHub Actions chạy test, build rồi đưa lên GitHub Pages.

Phông chữ Anybody và Be Vietnam Pro theo giấy phép SIL Open Font License. Mã nguồn theo giấy phép [MIT](LICENSE).
