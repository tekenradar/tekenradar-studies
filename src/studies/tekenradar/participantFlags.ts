export const ParticipantFlags = {
  ageFromPDiff: {
    key: 'ageFromPDiff'
  },
  ageCategory: {
    key: 'ageCategory',
    values: {
      child: 'child',
      adult: 'adult'
    }
  },
  contactData: {
    key: 'contactData',
    values: {
      active: 'active',
      autoRemove: 'removedAfter12Weeks',
      manual: 'deletedByUser'
    }
  },
  genderCategory: {
    key: 'gender',
    values: {
      male: 'male',
      female: 'female',
      other: 'other',
      unknown: 'unknown'
    }
  },
  postalCode: {
    key: 'postalCode',
    values: {
      known: 'known'
    }
  },
  tbExposure: {
    key: 'tbExposure',
    values: {
      known: 'known'
    }
  },
  flow: {
    key: 'flow',
    values: {
      TBflow: 'TBflow',
      EMflow: 'EMflow',
      FEflow: 'FEflow',
      LBflow: 'LBflow',
      Chronicflow: 'Chronicflow',
    },
  },
  followUp: {
    key: 'followUp',
    values: {
      active: 'active',
      finished: 'finished',
      quitted: 'quitted',
    }
  },
  weeklyTBreporter: {
    key: 'weeklyTBreporter',
    values: {
      init: 'init',
      true: 'true',
      false: 'false'
    }
  },
  kEM: {
    key: 'kEM',
    values: {
      likely: 'likely'
    }
  }, //LT 11-05-23
  aEM: {
    key: 'aEM',
    values: {
      likely: 'likely'
    }
  }, //LT 11-05-23
  NMG: {
    key: 'NMG',
    values: {
      true: 'true'
    }
  }, //MH 08-08-2024
  LPplus: {
    key: 'LPplus',
    values: {
      likely: 'likely'
    }
  }, //LT 27-08-2024
  PHQ_15_none: {
    key: 'PHQ_15_none',
    values: {
      true: 'true'
    }
  }, //MH 08-08-2024
  BioB: {
    key: 'BioB',
    values: {
      true: 'true'
    }
  }, //DW 04-07-2025
  LDexcluded: {
    key: 'LDexcluded',
    values: {
      true: 'true'
    }
  }, //LT 18-09-2025
  LBother: {
    key: 'LBother',
    values: {
      likely: 'likely'
    }
  },
  // Set by the recruitment list's study actions, see customRules/externalStudyActions.ts
  externalStudy: {
    name: {
      key: 'externalStudyName'
    },
    decision: {
      key: 'externalStudyDecision',
      values: {
        stopped: 'stopped',
        paused: 'paused12Months',
        continued: 'continued'
      }
    },
    changedAt: {
      key: 'externalStudyChangedAt'
    },
    pausedUntil: {
      key: 'externalStudyPausedUntil'
    },
    // Only during a pause: the earliest moment for the next survey, if the researcher ends it early
    continueEarliest: {
      key: 'externalStudyContinueEarliest'
    },
    // Only during a pause: the new date of the last postponed survey, to recognise the paused schedule
    lastPostponed: {
      key: 'externalStudyLastPostponed'
    },
    // Only while "continue" runs, see bringForward
    firstPostponed: {
      key: 'externalStudyFirstPostponed'
    },
  },
  consents: {
    defaultStudy: {
      key: 'consentDefaultStudy',
      values: {
        accepted: 'true',
      }
    },
    additionalStudies: {
      key: 'consentAdditionalStudies',
      values: {
        accepted: 'true',
        rejected: 'false'
      }
    },
  }
}
