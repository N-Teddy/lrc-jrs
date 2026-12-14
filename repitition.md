- ##
    const town = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(dto.townId),
      {
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.ACTIVITY_LOCATION_REQUIRED),
      },
    );
    const townId = town._id as Types.ObjectId;

    const hostTown = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(dto.hostTownId),
      {
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.ACTIVITY_HOST_TOWN_REQUIRED),
      },
    );
    const hostTownId = hostTown._id as Types.ObjectId;

- i also noticed that there are many private function about resolving something about town, even though there exist similar functions for other, the activity alone has many of them. we need to find a way to combine all that into one single robust and reusable helper methods for all the services that use them. first analyse the areas where the resolves are used then come up with the centralised resolve helper that can be used to satisfy thier use cases