# Hamtry framework internals

Энэ хавтас нь сангийн signal engine, DOM helper, Web Component суурь class-ийг
агуулна. Хуудас код нь public `@hamtry/library` импорт ашиглана. Дотоод модулиуд
өөрийн шууд dependency-г импортлож, public barrel руу эргэж импортлохгүй.

- [Хүний унших заавар](../../../../docs/README.md)
- [State болон DOM helper](../../../../docs/state-and-dom.md)
- [Class, Shadow DOM, lifecycle](../../../../docs/class-guide.md)
- [Agent API contract](../../../../docs/api-contract.md)
- [Agent architecture](../../../../docs/architecture.md)

Runtime-ийн unit test нь browser шаардахгүй engine модулийг шууд импортлоно.
Public library entry нь browser орчинд ажиллана.
