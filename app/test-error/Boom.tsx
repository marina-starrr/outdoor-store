"use client";

import { useEffect, useState } from "react";

/** Після гідратації падає під час відображення — як сторінка з обірваною відповіддю сервера */
export default function Boom() {
  const [broken, setBroken] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- помилка лише в браузері, після гідратації
  useEffect(() => setBroken(true), []);
  if (broken) throw new Error("Connection closed.");
  return <h1>Тестова сторінка</h1>;
}
