# Hamtry public library

Хуудас болон шинэ компонентын хэрэглэх public API `index.js` дотор байна.
Vite болон jsconfig хоёул `@hamtry/library` нэрийг энэ файл руу заана.
Одоогоор энэ нь төслийн доторх source library; npm дээр нийтлээгүй.

```js
import { registerComponents, applyDefaultTheme } from '@hamtry/library'

applyDefaultTheme()
registerComponents()
```

Бэлэн компонентууд shared design system-ийн CSS variable-уудыг open Shadow DOM
дотроо хэрэглэнэ. Fonts болон хадгалсан theme loader-ийг page entry ачаална.

- [Хүний заавар ба жишээнүүд](../../../docs/README.md)
- [Компонент ашиглах](../../../docs/components.md)
- [Design system холбоос](../../../docs/design-system.md)
- [Agent entry point](../../../docs/README.md)
