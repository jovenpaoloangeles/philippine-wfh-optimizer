/**
 * Holiday descriptions and historical context
 */
export interface HolidayDescription {
  name: string;
  description: string;
  type: 'regular' | 'special';
  historical?: string;
}

export const holidayDescriptions: Record<string, HolidayDescription> = {
  "New Year's Day": {
    name: "New Year's Day",
    description: "The first day of the year, celebrated with fireworks and family gatherings.",
    type: 'regular',
    historical: "Celebrated worldwide as the beginning of the Gregorian calendar year."
  },
  "Araw ng Kagitingan": {
    name: "Araw ng Kagitingan (Day of Valor)",
    description: "Commemorates the fall of Bataan during World War II.",
    type: 'regular',
    historical: "Also known as Bataan Day, it honors the Filipino and American soldiers who defended the Bataan peninsula in 1942."
  },
  "Maundy Thursday": {
    name: "Maundy Thursday",
    description: "Christian holy day during Holy Week, commemorating the Last Supper of Jesus Christ.",
    type: 'regular',
    historical: "Part of the Holy Week observance, date changes annually based on the liturgical calendar."
  },
  "Good Friday": {
    name: "Good Friday",
    description: "Christian holy day commemorating the crucifixion of Jesus Christ.",
    type: 'regular',
    historical: "Observed during Holy Week with solemn processions and religious services."
  },
  "Labor Day": {
    name: "Labor Day",
    description: "Celebrates the contributions of workers to the nation's economy and society.",
    type: 'regular',
    historical: "International Workers' Day celebrated worldwide on May 1st."
  },
  "Independence Day": {
    name: "Independence Day",
    description: "Commemorates the declaration of Philippine independence from Spain in 1898.",
    type: 'regular',
    historical: "Declared on June 12, 1898 in Kawit, Cavite by General Emilio Aguinaldo."
  },
  "National Heroes Day": {
    name: "National Heroes Day",
    description: "Honors all Philippine national heroes, known and unknown.",
    type: 'regular',
    historical: "Celebrated on the last Monday of August to recognize the contributions of Filipino heroes."
  },
  "Bonifacio Day": {
    name: "Bonifacio Day",
    description: "Commemorates the birth of Andres Bonifacio, founder of the Katipunan.",
    type: 'regular',
    historical: "Andres Bonifacio (1863-1897) was known as the 'Father of the Philippine Revolution'."
  },
  "Christmas Day": {
    name: "Christmas Day",
    description: "Christian celebration of the birth of Jesus Christ.",
    type: 'regular',
    historical: "One of the most important holidays in the predominantly Catholic Philippines."
  },
  "Rizal Day": {
    name: "Rizal Day",
    description: "Commemorates the death of national hero Dr. Jose Rizal.",
    type: 'regular',
    historical: "Dr. Jose Rizal was executed on December 30, 1896, sparking the Philippine Revolution."
  },
  "Chinese New Year": {
    name: "Chinese New Year",
    description: "Celebrates the beginning of the lunar new year in the Chinese calendar.",
    type: 'special',
    historical: "Reflects the strong Chinese influence on Philippine culture and history."
  },
  "Black Saturday": {
    name: "Black Saturday",
    description: "Christian holy day following Good Friday, commemorating Jesus' burial.",
    type: 'special',
    historical: "Part of the Holy Week observance, traditionally a day of mourning."
  },
  "Ninoy Aquino Day": {
    name: "Ninoy Aquino Day",
    description: "Commemorates the assassination of Senator Benigno 'Ninoy' Aquino Jr.",
    type: 'special',
    historical: "His death on August 21, 1983 became a catalyst for the People Power Revolution."
  },
  "All Saints' Day": {
    name: "All Saints' Day",
    description: "Christian day to honor all saints and martyrs.",
    type: 'special',
    historical: "Filipinos traditionally visit cemeteries to honor deceased loved ones."
  },
  "All Souls' Day": {
    name: "All Souls' Day",
    description: "Christian day to pray for the souls of the departed.",
    type: 'special',
    historical: "Continuation of All Saints' Day traditions, with families gathering at cemeteries."
  },
  "Feast of the Immaculate Conception of Mary": {
    name: "Feast of the Immaculate Conception of Mary",
    description: "Catholic feast day celebrating the Immaculate Conception of the Virgin Mary.",
    type: 'special',
    historical: "The Philippines is the largest Catholic country in Asia, making this a significant religious holiday."
  },
  "Christmas Eve": {
    name: "Christmas Eve",
    description: "The evening before Christmas Day, celebrated with family gatherings and midnight mass.",
    type: 'special',
    historical: "Filipino families traditionally hold Noche Buena, a festive family dinner on Christmas Eve."
  },
  "New Year's Eve": {
    name: "New Year's Eve",
    description: "The last day of the year, celebrated with fireworks and media noche (midnight meal).",
    type: 'special',
    historical: "Filipinos believe loud noises and fireworks drive away evil spirits for the coming year."
  },
  "All Saints' Day Eve": {
    name: "All Saints' Day Eve",
    description: "The day before All Saints' Day, when many families travel to their hometowns.",
    type: 'special'
  },
  "Eid'l Fitr": {
    name: "Eid'l Fitr (Feast of Ramadhan)",
    description: "Marks the end of Ramadan, the Islamic holy month of fasting.",
    type: 'regular',
    historical: "The date follows the Islamic calendar and is proclaimed shortly before it, on the advice of the National Commission on Muslim Filipinos."
  },
  "Eid'l Adha": {
    name: "Eid'l Adha (Feast of Sacrifice)",
    description: "Honors Abraham's willingness to sacrifice his son in obedience to God.",
    type: 'regular',
    historical: "The date follows the Islamic calendar and is proclaimed shortly before it, on the advice of the National Commission on Muslim Filipinos."
  },
  "Election Day": {
    name: "Election Day",
    description: "National and local elections.",
    type: 'special'
  }
};

/**
 * Get holiday description by name
 * @param name The holiday name
 * @returns Holiday description or null if not found
 */
export const getHolidayDescription = (name: string): HolidayDescription | null => {
  return holidayDescriptions[name] || null;
};
