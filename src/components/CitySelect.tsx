"use client";

import { useState } from "react";
import { CITIES, OTHER_CITY, isKnownCity } from "@/lib/cities";

export default function CitySelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [otherMode, setOtherMode] = useState(
    () => !!value && !isKnownCity(value)
  );

  return (
    <>
      <select
        id={id}
        className="form-select"
        value={otherMode ? OTHER_CITY : value}
        onChange={(e) => {
          const selected = e.target.value;
          if (selected === OTHER_CITY) {
            setOtherMode(true);
            onChange("");
          } else {
            setOtherMode(false);
            onChange(selected);
          }
        }}
        required={!otherMode}
      >
        <option value="" disabled>
          Выберите город
        </option>
        {CITIES.map((city) => (
          <option key={city} value={city}>
            {city}
          </option>
        ))}
        <option value={OTHER_CITY}>{OTHER_CITY}</option>
      </select>
      {otherMode && (
        <input
          type="text"
          className="form-control mt-2"
          placeholder="Название вашего города"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={60}
          required
          autoFocus
        />
      )}
    </>
  );
}