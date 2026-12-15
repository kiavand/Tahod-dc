export function meetingError(message: string) {
  const has = (s: string) => message.includes(s)
  if (has('not_authenticated')) return 'دوباره وارد شوید.'
  if (has('forbidden')) return 'شما اجازه‌ی این کار را ندارید.'
  if (has('booking_not_open')) return 'رزرو هنوز باز نشده است.'
  if (has('booking_closed')) return 'مهلت رزرو تمام شده است. با بالاسری مسئول تماس بگیرید.'
  if (has('location_required')) return 'محل جلسه را بنویسید.'
  if (has('already_booked')) return 'برای این هفته جلسه‌ای دارید.'
  if (has('slot_taken')) return 'این ساعت همین الان رزرو شد. ساعت دیگری انتخاب کنید.'
  if (has('slot_unavailable')) return 'این ساعت دیگر آزاد نیست.'
  if (has('two_hours_unavailable')) return 'برای این ساعت، جلسه‌ی ۲ ساعته ممکن نیست.'
  if (has('start_in_past')) return 'این ساعت گذشته است.'
  if (has('no_responsible_supervisor')) return 'بالاسری مسئول تعیین نشده است.'
  if (has('invalid_member')) return 'عضو معتبر و فعال نیست.'
  if (has('request_expired')) return 'مهلت این درخواست تمام شده است.'
  if (has('request_not_pending')) return 'درخواست قبلاً بررسی شده است.'
  if (has('cancel_window_closed')) return 'مهلت لغو تمام شده است. با بالاسری مسئول تماس بگیرید.'
  if (has('reason_required')) return 'نوشتن دلیل الزامی است.'
  if (has('not_cancellable')) return 'این جلسه دیگر قابل لغو نیست.'
  if (has('not_found')) return 'مورد پیدا نشد. صفحه را تازه کنید.'
  return 'خطایی رخ داد: ' + message
}
