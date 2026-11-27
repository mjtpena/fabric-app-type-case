import { AlmanacEntry } from './AlmanacEntry.js';
import { AppMarker } from './AppMarker.js';
import { CapacityMonth } from './CapacityMonth.js';
import { EstateEvent } from './EstateEvent.js';
import { EstateItem } from './EstateItem.js';
import { Person } from './Person.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  EstateItem: EstateItem;
  CapacityMonth: CapacityMonth;
  EstateEvent: EstateEvent;
  AlmanacEntry: AlmanacEntry;
};

export const schema = [Person, AppMarker, EstateItem, CapacityMonth, EstateEvent, AlmanacEntry];
