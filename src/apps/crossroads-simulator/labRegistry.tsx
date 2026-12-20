import React from 'react';
import { Chapter1Lab, Chapter2Lab, Chapter3Lab } from './labs/Act1Labs';
import { Chapter4Lab, Chapter5Lab, Chapter6Lab } from './labs/Act2Labs';
import { Chapter7Lab, Chapter8Lab, Chapter9Lab } from './labs/Act3Labs';
import { Chapter10Lab, Chapter11Lab, Chapter12Lab } from './labs/Act4Labs';
import type { LabComponentProps } from './labs/types';

export const Act1Chapter1: React.FC<LabComponentProps> = (props) => {
  if (props.chapter.id === 1) return <Chapter1Lab {...props} />;
  if (props.chapter.id === 2) return <Chapter2Lab {...props} />;
  return <Chapter3Lab {...props} />;
};

export const Act2Chapter4: React.FC<LabComponentProps> = (props) => {
  if (props.chapter.id === 4) return <Chapter4Lab {...props} />;
  if (props.chapter.id === 5) return <Chapter5Lab {...props} />;
  return <Chapter6Lab {...props} />;
};

export const Act3Chapter7: React.FC<LabComponentProps> = (props) => {
  if (props.chapter.id === 7) return <Chapter7Lab {...props} />;
  if (props.chapter.id === 8) return <Chapter8Lab {...props} />;
  return <Chapter9Lab {...props} />;
};

export const Act4Chapter10: React.FC<LabComponentProps> = (props) => {
  if (props.chapter.id === 10) return <Chapter10Lab {...props} />;
  if (props.chapter.id === 11) return <Chapter11Lab {...props} />;
  return <Chapter12Lab {...props} />;
};
