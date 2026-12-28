const meetingTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ulaanbaatar", month: "numeric", day: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

// Мэдэгдэл бүр юу болсныг бүтэн өгүүлбэрээр хэлнэ. Зарын нэр before, after хоёрын дунд орно.
export function notificationText(item, now = Date.now()) {
  if (item.kind === "message")
    return { title: "Шинэ мессеж ирлээ", before: "", after: item.title ? " зарын чат" : "" };
  if (item.kind === "inquiry")
    return {
      title: "Шинэ чатын хүсэлт ирлээ",
      before: item.title ? "Таны " : "",
      after: item.title ? " зарыг сонирхсон хүн тантай чат эхлүүллээ." : "Таны зарыг сонирхсон хүн тантай чат эхлүүллээ.",
    };
  if (item.kind === "publication")
    return {
      title: "Таны зар нийтлэгдлээ",
      before: "",
      after: item.title ? " зар бусад хэрэглэгчдэд харагдах боллоо." : "Зар тань бусад хэрэглэгчдэд харагдах боллоо.",
    };
  if (item.kind === "matching")
    return {
      title: "Танд тохирох шинэ зар гарлаа",
      before: "",
      after: item.title ? " зар таны хайлтын тохиргоонд таарч байна." : "Таны хайлтын тохиргоонд таарсан зар нийтлэгдсэн.",
    };
  if (item.kind === "reminder") {
    const past = item.startsAt && item.startsAt <= now;
    const at = item.startsAt &&
      Object.fromEntries(meetingTime.formatToParts(item.startsAt).map(({ type, value }) => [type, value]));
    return {
      title: past ? "Уулзалтын цаг өнгөрсөн" : "Уулзалт удахгүй эхэлнэ",
      before: at ? `${Number(at.month)}-р сарын ${Number(at.day)}-нд ${at.hour}:${at.minute} цагт ` : "",
      after: `${item.title ? " зарын " : ""}уулзалттай${past ? " байсан" : ""}.`,
    };
  }
  return { title: "Мэдэгдэл", before: "", after: "" };
}
