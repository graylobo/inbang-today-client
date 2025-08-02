"use client";

import {
  useGetAllCategories,
  useGetStreamerCategories,
  useSetStreamerCategories,
} from "@/hooks/category/useCategory";
import { useCrewPermissionsList } from "@/hooks/crew-permission/useCrewPermission";
import { useGetCrewMemberHistory } from "@/hooks/crew/useCrewMemberHistory";
import {
  useGetCrewRanksByCrewID,
  useGetCrews,
  useRemoveCrewMember,
} from "@/hooks/crew/useCrews";
import MemberHistoryTable from "@/components/common/MemberHistoryTable";
import MemberHistoryFormModal from "@/components/common/MemberHistoryFormModal";
import { useMemberHistoryManager } from "@/hooks/crew/useMemberHistoryManager";

import {
  useDeleteStreamer,
  useGetStreamers,
  useUpdateStreamer,
} from "@/hooks/streamer/useStreamer";
import { Streamer } from "@/hooks/streamer/useStreamer.type";
import {
  createCrewMemberHistory,
  CrewMemberHistoryData,
} from "@/libs/api/services/crew.service";
import {
  createStreamer,
  getStreamerById,
} from "@/libs/api/services/streamer.service";
import { StreamerSearchBox } from "@/components/common/StreamerSearchBox";
import { useAuthStore } from "@/store/authStore";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export interface StreamerFormData {
  name: string;
  soopId?: string;
  crewId?: number;
  rankId?: number;
  categoryIds?: number[];
  eventType?:
    | "join"
    | "leave"
    | "rank_change"
    | "basic_info_only"
    | "history_add";
  historyEventType?: "join" | "leave" | "rank_change";
  eventDate?: string;
  note?: string;
}

export default function AdminMembersPage() {
  const searchParams = useSearchParams();
  const crewIdParam = searchParams.get("crewId");
  const { isSuperAdmin, isAdmin } = useAuthStore();

  const [selectedMember, setSelectedMember] = useState<Streamer | null>(null);
  const [selectedCrewId, setSelectedCrewId] = useState<number | "all">(
    crewIdParam ? parseInt(crewIdParam) : "all"
  );
  const [activeTab, setActiveTab] = useState<"registerStreamer" | "manageCrew">(
    "registerStreamer"
  );

  // Get today's date in YYYY-MM-DD format for the default date
  const getTodayDate = () => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  };

  // 기본 폼 데이터 상태
  const [formData, setFormData] = useState<StreamerFormData>({
    name: "",
    soopId: "",
    crewId: 0,
    rankId: 0,
    categoryIds: [],
    eventType: "basic_info_only",
    eventDate: getTodayDate(),
    note: "",
  });

  // 신규 스트리머 등록을 위한 간소화된 폼 데이터
  const [newStreamerData, setNewStreamerData] = useState({
    name: "",
    soopId: "",
  });

  const resetForm = () => {
    setFormData({
      name: "",
      soopId: "",
      crewId: 0,
      rankId: 0,
      categoryIds: [],
      eventType: "basic_info_only",
      historyEventType: "join",
      eventDate: getTodayDate(),
      note: "",
    });
    setSelectedMember(null);
  };

  // 슈퍼어드민이 아닌 사용자가 기본정보 수정 모드에 있을 때 자동으로 다른 옵션으로 변경
  useEffect(() => {
    if (!isSuperAdmin && formData.eventType === "basic_info_only") {
      setFormData({
        ...formData,
        eventType: "history_add",
      });
    }
  }, [isSuperAdmin, formData.eventType]);

  const queryClient = useQueryClient();

  // 모든 크루 목록 조회
  const { data: allCrews } = useGetCrews();

  // 권한이 있는 크루 목록 조회
  const { crews: permittedCrews } = useCrewPermissionsList();

  // 선택된 크루의 계급 목록 조회
  const { data: ranks } = useGetCrewRanksByCrewID(
    formData.crewId?.toString() || ""
  );
  console.log("test:::", formData.crewId);
  // 모든 멤버 조회
  const { data: members, isLoading: isLoadingMembers } = useGetStreamers();

  // 모든 카테고리 조회
  const { data: categories, isLoading: isLoadingCategories } =
    useGetAllCategories();

  // 선택된 멤버의 카테고리 조회
  const { data: memberCategories, isLoading: isLoadingMemberCategories } =
    useGetStreamerCategories(selectedMember?.id);

  // 멤버 업데이트 mutation
  const { mutate: updateStreamer } = useUpdateStreamer(resetForm);

  // 멤버 삭제 mutation
  const { mutate: deleteStreamer } = useDeleteStreamer();

  // 멤버 크루 탈퇴 mutation
  const { mutate: removeFromCrew } = useRemoveCrewMember();

  // 카테고리 설정 mutation
  const { mutate: setCategories } = useSetStreamerCategories(() => {
    queryClient.invalidateQueries({ queryKey: ["crewMembers"] });
  });

  // Excel 카테고리 ID 찾기
  const excelCategoryId = categories?.find(
    (category) => category.name.toLowerCase() === "excel"
  )?.id;

  // 편집 가능한 크루 목록 가져오기
  const getEditableCrews = () => {
    // 슈퍼 어드민은 모든 크루 볼 수 있음
    if (isSuperAdmin) {
      return allCrews || [];
    }

    // 일반 어드민은 권한이 있는 크루만 볼 수 있음
    return permittedCrews || [];
  };

  const editableCrews = getEditableCrews();

  // 멤버의 카테고리 정보가 로드되면 폼에 반영
  useEffect(() => {
    if (memberCategories && selectedMember) {
      // 카테고리 ID 목록을 유지하되, 화면에 표시하지 않음
      const categoryIds = memberCategories.map((item) => item.category.id);
      setFormData((prev) => ({ ...prev, categoryIds }));
    }
  }, [memberCategories, selectedMember]);

  // 편집 권한이 없는 크루를 선택한 경우, 자동으로 'all'로 변경
  useEffect(() => {
    if (selectedCrewId !== "all" && !isSuperAdmin) {
      const hasPermission = permittedCrews?.some(
        (crew: any) => crew.id === selectedCrewId
      );
      if (!hasPermission) {
        setSelectedCrewId("all");
      }
    }
  }, [selectedCrewId, permittedCrews, isSuperAdmin]);

  // 선택된 멤버의 크루 히스토리 조회
  const { data: memberHistory, isLoading: isLoadingHistory } =
    useGetCrewMemberHistory(selectedMember?.id);

  // 히스토리 관리 커스텀 훅
  const historyManager = useMemberHistoryManager();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Early return 패턴으로 null 체크
    if (!selectedMember) {
      alert("스트리머를 먼저 선택해주세요.");
      return;
    }

    // 변수로 추출하여 null이 아님을 명확히 함
    const streamerId = selectedMember.id;
    const memberCrew = selectedMember.platforms?.find((p) => p.crew)?.crew;
    const memberRank = selectedMember.platforms?.find(
      (p) => p.crewRank
    )?.crewRank;

    // 필수 필드 검증
    const missingFields = [];
    if (!formData.name.trim()) missingFields.push("멤버 이름");
    if (!formData.soopId?.trim()) missingFields.push("숲 ID (SOOP ID)");

    // 크루 관련 필드는 기본 정보만 수정하는 경우에는 필수가 아님
    if (formData.eventType !== "basic_info_only") {
      if (!formData.crewId) missingFields.push("크루");
      if (!formData.rankId) missingFields.push("계급");
      if (!formData.eventDate) missingFields.push("이벤트 날짜");
    }

    if (missingFields.length > 0) {
      alert(`다음 필드를 입력해주세요: ${missingFields.join(", ")}`);
      return;
    }

    // 슈퍼어드민이 아니면서 해당 크루에 대한 권한이 없는 경우 거부
    if (formData.eventType !== "basic_info_only" && !isSuperAdmin) {
      const hasPermission = permittedCrews?.some(
        (crew: any) => crew.id === formData.crewId
      );
      if (!hasPermission) {
        alert("이 크루에 대한 편집 권한이 없습니다.");
        return;
      }
    }

    // Excel 카테고리 ID 설정
    const formDataWithExcel = {
      ...formData,
      categoryIds: excelCategoryId ? [excelCategoryId] : [],
    };

    // 히스토리 데이터 준비
    const historyData = {
      streamerId,
      crewId:
        formData.eventType === "join" ? formData.crewId : memberCrew?.id || 0,
      eventType: formData.eventType as "join" | "leave" | "rank_change",
      eventDate: formData.eventDate,
      note: formData.note,
      // 직급 변경인 경우 이전 직급과 새 직급 정보 추가
      oldRankId:
        formData.eventType === "rank_change"
          ? memberRank?.id
          : formData.eventType === "leave" && memberRank
          ? memberRank.id
          : undefined,
      newRankId:
        formData.eventType === "rank_change" || formData.eventType === "join"
          ? formData.rankId
          : undefined,
    };

    // 퇴사 이벤트인 경우, 히스토리를 먼저 기록하고 나서 크루에서 제거
    if (formData.eventType === "leave" && memberCrew) {
      // 히스토리 기록 후 API 응답을 기다렸다가 크루에서 제거
      createCrewMemberHistory(historyData as CrewMemberHistoryData)
        .then(() => {
          // 히스토리 기록 성공 후 크루에서 제거
          return removeFromCrew(streamerId);
        })
        .then(() => {
          // 성공적으로 처리되면 쿼리 캐시 무효화
          queryClient.invalidateQueries({ queryKey: ["members"] });
          queryClient.invalidateQueries({ queryKey: ["memberHistories"] });
          // 폼 초기화
          resetForm();
        })
        .catch((error) => {
          console.error("퇴사 처리 중 오류 발생:", error);
          alert("퇴사 처리 중 오류가 발생했습니다.");
        });
    } else {
      // 입사 또는 직급 변경의 경우 기존 로직 유지
      updateStreamer({
        id: streamerId,
        member: formDataWithExcel,
        history: historyData as any,
      });

      // Excel 카테고리 정보 설정
      if (excelCategoryId) {
        setCategories({
          streamerId,
          categoryIds: [excelCategoryId],
        });
      }

      // 폼 초기화
      resetForm();
    }
  };

  // 스트리머 등록 폼 제출 핸들러 (기본 정보만)
  const handleStreamerRegister = (e: React.FormEvent) => {
    e.preventDefault();

    // 필수 필드 검증
    if (!newStreamerData.name.trim() || !newStreamerData.soopId?.trim()) {
      alert("이름과 숲 ID를 입력해주세요.");
      return;
    }

    // 스트리머 기본 정보만 생성
    createStreamer({
      name: newStreamerData.name,
      soopId: newStreamerData.soopId,
    })
      .then(() => {
        alert("스트리머가 등록되었습니다.");
        setNewStreamerData({ name: "", soopId: "" });
      })
      .catch((error) => {
        console.error("스트리머 등록 실패:", error);
        alert("스트리머 등록에 실패했습니다.");
      });
  };

  // 스트리머 폼에서만 사용하는 리셋
  const resetStreamerForm = () => {
    setNewStreamerData({ name: "", soopId: "" });
  };

  // 크루 멤버십 관리 폼 제출 핸들러
  const handleCrewMembershipUpdate = (e: React.FormEvent) => {
    e.preventDefault();

    // Early return 패턴으로 null 체크
    if (!selectedMember) {
      alert("스트리머를 먼저 선택해주세요.");
      return;
    }

    // 변수로 추출하여 null이 아님을 명확히 함
    const streamerId = selectedMember.id;
    const memberCrew = selectedMember.platforms?.find((p) => p.crew)?.crew;
    const memberRank = selectedMember.platforms?.find(
      (p) => p.crewRank
    )?.crewRank;

    // 필수 필드 검증
    const missingFields = [];

    // 이벤트 타입에 따른 필수 필드 검증
    if (formData.eventType === "basic_info_only") {
      if (!formData.name.trim()) missingFields.push("스트리머 이름");
      if (!formData.soopId?.trim()) missingFields.push("숲 ID (SOOP ID)");
    } else if (formData.eventType === "history_add") {
      if (!formData.crewId) missingFields.push("크루");
      if (!formData.historyEventType) missingFields.push("히스토리 타입");
      if (
        (formData.historyEventType === "join" ||
          formData.historyEventType === "rank_change") &&
        !formData.rankId
      ) {
        missingFields.push("계급");
      }
    } else if (formData.eventType === "join") {
      if (!formData.crewId) missingFields.push("크루");
      if (!formData.rankId) missingFields.push("계급");
    } else if (formData.eventType === "rank_change") {
      if (formData.rankId === 0) missingFields.push("새 계급");
      if (formData.rankId === memberRank?.id) {
        alert("현재와 동일한 계급을 선택하셨습니다. 다른 계급을 선택해주세요.");
        return;
      }
    }

    if (formData.eventType !== "basic_info_only" && !formData.eventDate) {
      missingFields.push("이벤트 날짜");
    }

    if (missingFields.length > 0) {
      alert(`다음 필드를 입력해주세요: ${missingFields.join(", ")}`);
      return;
    }

    // 슈퍼어드민이 아니면서 해당 크루에 대한 권한이 없는 경우 거부 (기본 정보 수정 제외)
    if (formData.eventType !== "basic_info_only" && !isSuperAdmin) {
      const hasPermission = permittedCrews?.some(
        (crew: any) => crew.id === formData.crewId
      );
      if (!hasPermission) {
        alert("이 크루에 대한 편집 권한이 없습니다.");
        return;
      }
    }

    // Excel 카테고리 ID 설정
    const formDataWithExcel = {
      ...formData,
      categoryIds: excelCategoryId ? [excelCategoryId] : [],
    };

    // 기본 정보 수정 처리
    if (formData.eventType === "basic_info_only") {
      // 기본 정보만 업데이트
      updateStreamer({
        id: streamerId,
        member: {
          name: formData.name,
          soopId: formData.soopId,
          categoryIds: excelCategoryId ? [excelCategoryId] : [],
          eventType: "basic_info_only",
        },
        history: {
          streamerId,
          crewId: 0,
          eventType: "join", // 기본값 (실제로는 사용되지 않음)
          eventDate: "",
          note: "",
        } as any,
      });

      // Excel 카테고리 정보 설정
      if (excelCategoryId) {
        setCategories({
          streamerId,
          categoryIds: [excelCategoryId],
        });
      }

      resetForm();
      return;
    }

    // 히스토리 추가 처리
    if (formData.eventType === "history_add") {
      // 과거 히스토리 여부 판단 로직
      const isHistoricalEntry = (() => {
        const memberCrew = selectedMember.platforms?.find((p) => p.crew)?.crew;
        if (!memberCrew || !memberHistory) return false;

        // 현재 소속 크루의 가장 최근 입사/직급변경 날짜 찾기
        const currentCrewHistories = memberHistory.filter(
          (h: any) =>
            h.crew.id === memberCrew?.id &&
            (h.eventType === "join" || h.eventType === "rank_change")
        );

        if (currentCrewHistories.length === 0) return false;

        const latestCurrentCrewDate = currentCrewHistories.sort(
          (a: any, b: any) =>
            new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime()
        )[0].eventDate;

        // 추가하려는 히스토리 날짜가 현재 소속 크루의 최신 날짜보다 이전이면 과거 히스토리
        const eventDate = new Date(formData.eventDate!);
        const currentCrewLatestDate = new Date(latestCurrentCrewDate);

        return eventDate < currentCrewLatestDate;
      })();

      const historyData: any = {
        streamerId,
        crewId: formData.crewId,
        eventType: formData.historyEventType,
        eventDate: formData.eventDate,
        note: formData.note,
        newRankId:
          formData.historyEventType === "join" ||
          formData.historyEventType === "rank_change"
            ? formData.rankId
            : undefined,
        isHistoricalEntry,
      };

      // 히스토리만 추가 (실제 멤버 정보는 변경하지 않음)
      createCrewMemberHistory(historyData as CrewMemberHistoryData)
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ["memberHistories"] });
          queryClient.invalidateQueries({ queryKey: ["streamers"] }); // 과거 히스토리가 아닌 경우 스트리머 정보도 무효화

          // 크루 상세 정보 무효화
          if (formData.crewId) {
            queryClient.invalidateQueries({
              queryKey: ["crew", formData.crewId.toString()],
            });
          }

          resetForm();

          const successMessage = isHistoricalEntry
            ? "과거 히스토리가 성공적으로 추가되었습니다. (현재 소속에는 영향 없음)"
            : "히스토리가 성공적으로 추가되었습니다.";
          alert(successMessage);
        })
        .catch((error) => {
          console.error("히스토리 추가 중 오류 발생:", error);
          alert(error);
        });
      return;
    }

    // 퇴사 이벤트 처리
    if (formData.eventType === "leave" && memberCrew) {
      const crewId = memberCrew.id;

      // Type assertion을 사용하여 타입 오류 해결
      const leaveHistoryData: any = {
        streamerId,
        crewId,
        eventType: "leave",
        eventDate: formData.eventDate,
        note: formData.note,
        oldRankId: memberRank?.id,
      };

      // API 호출
      createCrewMemberHistory(leaveHistoryData as CrewMemberHistoryData)
        .then(() => removeFromCrew(streamerId))
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ["members"] });
          queryClient.invalidateQueries({ queryKey: ["memberHistories"] });
          resetForm();
        })
        .catch((error) => {
          console.error("퇴사 처리 중 오류:", error);
          alert("퇴사 처리 중 오류가 발생했습니다.");
        });
    } else {
      // 입사 또는 직급 변경 이벤트 처리
      // Type assertion을 사용하여 타입 오류 해결
      const historyData: any = {
        streamerId,
        crewId:
          formData.eventType === "join" ? formData.crewId : memberCrew?.id || 0,
        eventType: formData.eventType,
        eventDate: formData.eventDate,
        note: formData.note,
        oldRankId:
          formData.eventType === "rank_change" ? memberRank?.id : undefined,
        newRankId:
          formData.eventType === "rank_change" || formData.eventType === "join"
            ? formData.rankId
            : undefined,
      };

      // 멤버 업데이트 및 히스토리 생성
      if (streamerId) {
        updateStreamer({
          id: streamerId,
          member: formDataWithExcel,
          history: historyData as any,
        });

        // Excel 카테고리 정보 설정
        if (excelCategoryId) {
          setCategories({
            streamerId,
            categoryIds: [excelCategoryId],
          });
        }
      }

      resetForm();
    }
  };

  const handleEdit = (member: Streamer) => {
    // 슈퍼어드민이 아니면서 해당 크루에 대한 권한이 없는 경우 거부
    if (!isSuperAdmin && member.crew) {
      const hasPermission = permittedCrews?.some(
        (crew: any) => crew.id === member.crew?.id
      );
      if (!hasPermission) {
        alert("이 멤버를 편집할 권한이 없습니다.");
        return;
      }
    }

    setSelectedMember(member);

    // 기본적으로 기본 정보 수정을 선택하도록 설정
    setFormData({
      name: member.name,
      soopId: member.soopId || "",
      crewId: member?.crew?.id || 0,
      rankId: member?.rank?.id || 0,
      categoryIds: [], // 초기값으로 빈 배열 설정, memberCategories 로드 후 업데이트됨
      eventType: "basic_info_only",
      historyEventType: "join",
      eventDate: getTodayDate(),
      note: "",
    });
    setActiveTab("manageCrew"); // 크루 멤버십 탭으로 전환
  };

  // 검색 결과를 선택하는 핸들러
  const handleSelectSearchResult = (streamer: Streamer) => {
    // 스트리머 ID로 전체 데이터 조회
    fetchStreamerDetails(streamer.id);
  };

  // 스트리머 상세 정보 조회 및 수정 모드 설정
  const fetchStreamerDetails = async (streamerId: number) => {
    try {
      // API 호출하여 스트리머 상세 정보 조회
      const streamerDetails = await getStreamerById(streamerId);

      const soopPlatform = streamerDetails.platforms?.find(
        (p: any) => p.platform?.name === "soop"
      );
      const memberCrew = streamerDetails.platforms?.find(
        (p: any) => p.crew
      )?.crew;
      const memberRank = streamerDetails.platforms?.find(
        (p: any) => p.crewRank
      )?.crewRank;
      const gameProfile = streamerDetails.gameProfiles?.find(
        (p: any) => p.game?.name === "starcraft"
      );

      const memberData: Streamer = {
        id: streamerDetails.id,
        name: streamerDetails.name,
        soopId: soopPlatform?.platformStreamerId,
        crew: memberCrew,
        rank: memberRank,
        race: gameProfile?.race,
        tier: gameProfile?.tier,
        platforms: streamerDetails.platforms, // 새로운 구조 유지
      };

      // 수정 모드 설정
      setSelectedMember(memberData);

      // 폼 데이터 업데이트 (기본 정보 수정을 기본값으로 설정)
      setFormData({
        name: memberData.name,
        soopId: memberData.soopId || "",
        crewId: memberData.crew?.id || 0,
        rankId: memberData.rank?.id || 0,
        categoryIds: [],
        eventType: "basic_info_only",
        historyEventType: "join",
        eventDate: getTodayDate(),
        note: "",
      });

      // 크루 멤버십 탭으로 전환
      setActiveTab("manageCrew");
    } catch (error) {
      console.error("Error fetching streamer details:", error);
      // 에러 시 폼 초기화
      resetForm();
    }
  };

  // 멤버 목록 필터링 및 정렬
  const filteredMembers = members
    ?.filter((member) => {
      // 크루 정보가 없는 멤버는 건너뜀
      const memberCrew = member.platforms?.find((p) => p.crew)?.crew;
      if (!memberCrew) return false;

      // 슈퍼어드민이면 모든 멤버 또는 선택된 크루의 멤버 표시
      if (isSuperAdmin) {
        return selectedCrewId === "all" || memberCrew?.id === selectedCrewId;
      }

      // 일반 어드민은 권한이 있는 크루의 멤버만 표시
      const hasPermissionForCrew = permittedCrews?.some(
        (crew: any) => crew.id === memberCrew?.id
      );
      return (
        hasPermissionForCrew &&
        (selectedCrewId === "all" || memberCrew?.id === selectedCrewId)
      );
    })
    .sort((a, b) => {
      // 멤버에 크루 정보가 없는 경우 처리
      const aCrew = a.platforms?.find((p) => p.crew)?.crew;
      const bCrew = b.platforms?.find((p) => p.crew)?.crew;
      if (!aCrew || !bCrew) return 0;

      // 먼저 크루 이름으로 정렬
      const crewCompare = aCrew?.name?.localeCompare(bCrew?.name || "");
      if (crewCompare !== 0) return crewCompare;

      // 같은 크루 내에서는 계급 레벨로 정렬 (계급 정보가 없는 경우 처리)
      const aRank = a.platforms?.find((p) => p.crewRank)?.crewRank;
      const bRank = b.platforms?.find((p) => p.crewRank)?.crewRank;
      if (!aRank || !bRank) return 0;
      return aRank.id - bRank.id;
    });

  if (isLoadingMembers || isLoadingCategories) return <div>로딩 중...</div>;

  return (
    <div className="space-y-6">
      {/* 탭 선택 UI */}
      <div className="border-b border-gray-200">
        <nav className="flex -mb-px">
          <button
            onClick={() => setActiveTab("registerStreamer")}
            className={`py-4 px-6 text-sm font-medium ${
              activeTab === "registerStreamer"
                ? "border-b-2 border-blue-500 text-blue-600"
                : "text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            스트리머 등록
          </button>
          <button
            onClick={() => setActiveTab("manageCrew")}
            className={`py-4 px-6 text-sm font-medium ${
              activeTab === "manageCrew"
                ? "border-b-2 border-blue-500 text-blue-600"
                : "text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            스트리머 관리
          </button>
        </nav>
      </div>

      {/* 스트리머 등록 폼 - 슈퍼어드민만 접근 가능 */}
      {activeTab === "registerStreamer" && (
        <div className="bg-white shadow-sm rounded-lg p-6">
          <h2 className="text-lg font-medium mb-4">스트리머 신규 등록</h2>
          {isSuperAdmin ? (
            <form onSubmit={handleStreamerRegister}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    스트리머 이름
                  </label>
                  <input
                    type="text"
                    value={newStreamerData.name}
                    onChange={(e) =>
                      setNewStreamerData({
                        ...newStreamerData,
                        name: e.target.value,
                      })
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    숲 ID (SOOP ID)
                  </label>
                  <input
                    type="text"
                    value={newStreamerData.soopId}
                    onChange={(e) =>
                      setNewStreamerData({
                        ...newStreamerData,
                        soopId: e.target.value,
                      })
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="예: woowakgood, dkdlel123"
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    프로필 이미지와 방송국 URL은 숲 ID에서 자동 생성됩니다.
                  </p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                  >
                    스트리머 등록
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500">
                슈퍼어드민만 스트리머를 등록할 수 있습니다.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 크루 멤버십 관리 */}
      {activeTab === "manageCrew" && (
        <>
          <div className="bg-white shadow-sm rounded-lg p-6">
            <h2 className="text-lg font-medium mb-4">스트리머 관리</h2>

            {/* 스트리머 검색 섹션 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                스트리머 검색
              </label>
              <StreamerSearchBox
                onSelectStreamer={handleSelectSearchResult}
                placeholder="스트리머 이름 또는 숲 ID로 검색"
                description="스트리머를 검색하여 크루 멤버를 관리하세요."
                showCrewInfo={false}
              />
            </div>

            {/* 선택된 스트리머 - 크루 멤버십 관리 폼 */}
            {selectedMember && (
              <form onSubmit={handleCrewMembershipUpdate}>
                <div className="p-4 bg-gray-50 rounded-lg mb-4">
                  <div className="flex items-center mb-4">
                    {selectedMember.soopId ? (
                      <img
                        src={`https://profile.img.sooplive.co.kr/LOGO/${selectedMember.soopId.slice(
                          0,
                          2
                        )}/${selectedMember.soopId}/${
                          selectedMember.soopId
                        }.jpg`}
                        alt={selectedMember.name}
                        className="w-10 h-10 rounded-full mr-3"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            "https://via.placeholder.com/40";
                        }}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center mr-3">
                        <span className="text-gray-500">👤</span>
                      </div>
                    )}
                    <div>
                      <h3 className="text-lg font-medium">
                        {selectedMember.name}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {selectedMember.soopId || "ID 없음"}
                        {(() => {
                          const memberCrew = selectedMember.platforms?.find(
                            (p) => p.crew
                          )?.crew;
                          return memberCrew ? ` • ${memberCrew.name}` : "";
                        })()}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* 입사/퇴사 선택 */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        이벤트 타입
                      </label>
                      <div className="mt-2 space-x-4">
                        {isSuperAdmin && (
                          <label className="inline-flex items-center">
                            <input
                              type="radio"
                              name="eventType"
                              value="basic_info_only"
                              checked={formData.eventType === "basic_info_only"}
                              onChange={() =>
                                setFormData({
                                  ...formData,
                                  eventType: "basic_info_only",
                                })
                              }
                              className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                            />
                            <span className="ml-2 text-sm text-gray-700">
                              기본 정보 수정
                            </span>
                          </label>
                        )}
                        <label
                          className={`inline-flex items-center ${
                            !selectedMember.platforms?.find((p) => p.crew)?.crew
                              ? ""
                              : "opacity-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name="eventType"
                            value="join"
                            checked={formData.eventType === "join"}
                            onChange={() =>
                              setFormData({ ...formData, eventType: "join" })
                            }
                            disabled={
                              !!selectedMember.platforms?.find((p) => p.crew)
                                ?.crew
                            }
                            className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                          />
                          <span className="ml-2 text-sm text-gray-700">
                            크루 입사
                          </span>
                        </label>
                        <label
                          className={`inline-flex items-center ${
                            selectedMember.platforms?.find((p) => p.crew)?.crew
                              ? ""
                              : "opacity-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name="eventType"
                            value="leave"
                            checked={formData.eventType === "leave"}
                            onChange={() =>
                              setFormData({ ...formData, eventType: "leave" })
                            }
                            disabled={
                              !selectedMember.platforms?.find((p) => p.crew)
                                ?.crew
                            }
                            className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                          />
                          <span className="ml-2 text-sm text-gray-700">
                            크루 퇴사
                          </span>
                        </label>
                        <label
                          className={`inline-flex items-center ${
                            selectedMember.platforms?.find((p) => p.crew)?.crew
                              ? ""
                              : "opacity-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name="eventType"
                            value="rank_change"
                            checked={formData.eventType === "rank_change"}
                            onChange={() =>
                              setFormData({
                                ...formData,
                                eventType: "rank_change",
                              })
                            }
                            disabled={
                              !selectedMember.platforms?.find((p) => p.crew)
                                ?.crew
                            }
                            className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                          />
                          <span className="ml-2 text-sm text-gray-700">
                            직급 변경
                          </span>
                        </label>
                        <label className="inline-flex items-center">
                          <input
                            type="radio"
                            name="eventType"
                            value="history_add"
                            checked={formData.eventType === "history_add"}
                            onChange={() =>
                              setFormData({
                                ...formData,
                                eventType: "history_add",
                              })
                            }
                            className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                          />
                          <span className="ml-2 text-sm text-gray-700">
                            히스토리 추가
                          </span>
                        </label>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">
                        {formData.eventType === "basic_info_only"
                          ? "스트리머의 기본 정보(이름, 숲 ID)를 수정할 수 있습니다."
                          : formData.eventType === "history_add"
                          ? "과거 크루 입사/퇴사/직급변경 기록을 추가할 수 있습니다. 현재 크루 상태와 무관하게 히스토리를 추가할 수 있습니다."
                          : selectedMember.platforms?.find((p) => p.crew)?.crew
                          ? "멤버가 현재 크루에 속해있어 직급 변경 또는 퇴사를 선택할 수 있습니다."
                          : "멤버가 크루에 속해있지 않아 입사만 선택 가능합니다."}
                      </p>
                    </div>

                    {/* 기본 정보 수정인 경우 이름과 숲 ID 입력 */}
                    {formData.eventType === "basic_info_only" && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">
                            스트리머 이름
                          </label>
                          <input
                            type="text"
                            value={formData.name}
                            onChange={(e) =>
                              setFormData({ ...formData, name: e.target.value })
                            }
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">
                            숲 ID (SOOP ID)
                          </label>
                          <input
                            type="text"
                            value={formData.soopId}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                soopId: e.target.value,
                              })
                            }
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            placeholder="예: woowakgood, dkdlel123"
                            required
                          />
                          <p className="mt-1 text-xs text-gray-500">
                            프로필 이미지와 방송국 URL은 숲 ID에서 자동
                            생성됩니다.
                          </p>
                        </div>
                      </>
                    )}

                    {/* 히스토리 추가인 경우 */}
                    {formData.eventType === "history_add" && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">
                            크루 선택
                          </label>
                          <select
                            value={formData.crewId}
                            onChange={(e) => {
                              const newCrewId = Number(e.target.value);
                              setFormData({
                                ...formData,
                                crewId: newCrewId,
                                rankId: 0,
                              });
                            }}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            required
                          >
                            <option value={0}>크루 선택</option>
                            {allCrews?.map((crew: any) => (
                              <option key={crew.id} value={crew.id}>
                                {crew.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        {formData.crewId && formData.crewId > 0 && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700">
                              히스토리 타입
                            </label>
                            <select
                              value={formData.historyEventType || "join"}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  historyEventType: e.target.value as
                                    | "join"
                                    | "leave"
                                    | "rank_change",
                                })
                              }
                              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                              required
                            >
                              <option value="join">입사</option>
                              <option value="leave">퇴사</option>
                              <option value="rank_change">직급 변경</option>
                            </select>
                          </div>
                        )}
                        {formData.crewId &&
                          formData.crewId > 0 &&
                          (formData.historyEventType === "join" ||
                            formData.historyEventType === "rank_change") && (
                            <div>
                              <label className="block text-sm font-medium text-gray-700">
                                계급
                              </label>
                              <select
                                value={formData.rankId}
                                onChange={(e) =>
                                  setFormData({
                                    ...formData,
                                    rankId: Number(e.target.value),
                                  })
                                }
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                                required
                              >
                                <option value={0}>계급 선택</option>
                                {ranks?.map((rank: any) => (
                                  <option key={rank.id} value={rank.id}>
                                    {rank.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                      </>
                    )}

                    {/* 입사인 경우 크루 및 계급 선택 */}
                    {formData.eventType === "join" && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">
                            크루
                          </label>
                          <select
                            value={formData.crewId}
                            onChange={(e) => {
                              const newCrewId = Number(e.target.value);
                              setFormData({
                                ...formData,
                                crewId: newCrewId,
                                rankId: 0,
                              });
                            }}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            required
                          >
                            <option value={0}>크루 선택</option>
                            {editableCrews?.map((crew: any) => (
                              <option key={crew.id} value={crew.id}>
                                {crew.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        {Boolean(formData.crewId && formData.crewId > 0) && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700">
                              계급
                            </label>
                            <select
                              value={formData.rankId}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  rankId: Number(e.target.value),
                                })
                              }
                              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                              required
                            >
                              <option value={0}>계급 선택</option>
                              {ranks?.map((rank: any) => (
                                <option key={rank.id} value={rank.id}>
                                  {rank.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </>
                    )}

                    {/* 직급 변경인 경우 계급만 선택 */}
                    {formData.eventType === "rank_change" &&
                      selectedMember.platforms?.find((p) => p.crew)?.crew && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700">
                            새 계급
                          </label>
                          <select
                            value={formData.rankId}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                rankId: Number(e.target.value),
                              })
                            }
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            required
                          >
                            <option value={0}>계급 선택</option>
                            {ranks?.map((rank: any) => (
                              <option
                                key={rank.id}
                                value={rank.id}
                                disabled={
                                  rank.id ===
                                  selectedMember.platforms?.find(
                                    (p) => p.crewRank
                                  )?.crewRank?.id
                                }
                              >
                                {rank.name}
                                {rank.id ===
                                selectedMember.platforms?.find(
                                  (p) => p.crewRank
                                )?.crewRank?.id
                                  ? " (현재 계급)"
                                  : ""}
                              </option>
                            ))}
                          </select>
                          <p className="mt-1 text-xs text-gray-500">
                            현재 계급:{" "}
                            {selectedMember.platforms?.find((p) => p.crewRank)
                              ?.crewRank?.name || "없음"}
                          </p>
                        </div>
                      )}

                    {/* 이벤트 날짜 (기본 정보 수정 시에는 표시하지 않음) */}
                    {formData.eventType !== "basic_info_only" && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          이벤트 날짜
                        </label>
                        <input
                          type="date"
                          value={formData.eventDate}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              eventDate: e.target.value,
                            })
                          }
                          max={getTodayDate()}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                          required
                        />
                      </div>
                    )}

                    {/* 비고 (메모) - 기본 정보 수정 시에는 표시하지 않음 */}
                    {formData.eventType !== "basic_info_only" && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          비고 사항
                        </label>
                        <textarea
                          value={formData.note}
                          onChange={(e) =>
                            setFormData({ ...formData, note: e.target.value })
                          }
                          rows={3}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                          placeholder="입사/퇴사 관련 비고 사항을 입력하세요"
                        />
                      </div>
                    )}

                    <div className="flex justify-end space-x-3">
                      <button
                        type="button"
                        onClick={resetForm}
                        className="px-4 py-2 text-sm text-gray-700 hover:text-gray-900"
                      >
                        취소
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                      >
                        {formData.eventType === "basic_info_only"
                          ? "정보 수정"
                          : "저장"}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}
          </div>

          {/* 멤버 히스토리 */}
          {selectedMember && !isLoadingHistory && (
            <div className="mt-6">
              <MemberHistoryTable
                streamerId={selectedMember.id}
                memberName={selectedMember.name}
                showActions={true}
                onAdd={() => {
                  const memberCrew = selectedMember.platforms?.find(
                    (p) => p.crew
                  )?.crew;
                  const memberRank = selectedMember.platforms?.find(
                    (p) => p.crewRank
                  )?.crewRank;
                  const memberInfo = {
                    id: selectedMember.id,
                    name: selectedMember.name,
                    currentCrew: memberCrew
                      ? {
                          id: memberCrew.id,
                          name: memberCrew.name,
                        }
                      : undefined,
                    currentRank: memberRank
                      ? {
                          id: memberRank.id,
                          name: memberRank.name,
                        }
                      : undefined,
                  };
                  historyManager.handleAddHistory(
                    selectedMember.id,
                    memberInfo
                  );
                }}
                onEdit={historyManager.handleEditHistory}
                onDelete={historyManager.handleDeleteHistory}
              />
            </div>
          )}

          {/* 히스토리 관련 모달들 */}
          <MemberHistoryFormModal
            isOpen={historyManager.isHistoryEditModalOpen}
            onClose={historyManager.closeEditModal}
            onSubmit={historyManager.handleHistoryEditSubmit}
            title="히스토리 수정"
            initialData={historyManager.editModalInitialData}
            currentMember={historyManager.currentMember || undefined}
          />

          <MemberHistoryFormModal
            isOpen={historyManager.isHistoryAddModalOpen}
            onClose={historyManager.closeAddModal}
            onSubmit={historyManager.handleHistoryAddSubmit}
            title="히스토리 추가"
            currentMember={historyManager.currentMember || undefined}
          />

          {/* 멤버 목록 필터 및 리스트 */}
          <div className="mt-6">
            <div className="flex justify-end mb-4">
              <select
                value={selectedCrewId}
                onChange={(e) =>
                  setSelectedCrewId(
                    e.target.value === "all" ? "all" : Number(e.target.value)
                  )
                }
                className="rounded-md border-gray-300"
              >
                <option value="all">모든 크루</option>
                {editableCrews?.map((crew: any) => (
                  <option key={crew.id} value={crew.id}>
                    {crew.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-white shadow-sm rounded-lg">
              {filteredMembers?.length === 0 ? (
                <div className="p-4 text-center text-gray-500">
                  표시할 멤버가 없습니다.
                </div>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {filteredMembers?.map((member) => (
                    <li
                      key={member.id}
                      className="p-4 hover:bg-gray-50 cursor-pointer"
                      onClick={() => handleEdit(member)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          {(() => {
                            const soopPlatform = member.platforms?.find(
                              (p) => p.platform?.name === "soop"
                            );
                            const soopId = soopPlatform?.platformStreamerId;
                            return soopId ? (
                              <img
                                src={`https://profile.img.sooplive.co.kr/LOGO/${soopId.slice(
                                  0,
                                  2
                                )}/${soopId}/${soopId}.jpg`}
                                alt={member?.name}
                                className="w-10 h-10 rounded-full"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                                <span className="text-gray-500">👤</span>
                              </div>
                            );
                          })()}
                          <div>
                            <h3 className="text-lg font-medium">
                              {member?.name}
                              <span className="ml-2 text-sm text-gray-500">
                                (
                                {
                                  member?.platforms?.find((p) => p.crewRank)
                                    ?.crewRank?.name
                                }
                                )
                              </span>
                            </h3>
                            <p className="text-sm text-gray-500">
                              {
                                member?.platforms?.find((p) => p.crew)?.crew
                                  ?.name
                              }
                              {(() => {
                                const soopPlatform = member.platforms?.find(
                                  (p) => p.platform?.name === "soop"
                                );
                                const soopId = soopPlatform?.platformStreamerId;
                                return soopId ? (
                                  <a
                                    href={`https://ch.sooplive.co.kr/${soopId}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-2 text-blue-500"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    방송 보기
                                  </a>
                                ) : null;
                              })()}
                            </p>
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              // 슈퍼어드민이 아니면서 해당 크루에 대한 권한이 없는 경우 거부
                              const memberCrew = member.platforms?.find(
                                (p) => p.crew
                              )?.crew;
                              if (!isSuperAdmin && memberCrew) {
                                const hasPermission = permittedCrews?.some(
                                  (crew: any) => crew.id === memberCrew?.id
                                );
                                if (!hasPermission) {
                                  alert("이 멤버를 삭제할 권한이 없습니다.");
                                  return;
                                }
                              }

                              if (
                                window.confirm(
                                  "정말로 이 멤버를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다."
                                )
                              ) {
                                deleteStreamer(member.id);
                              }
                            }}
                            className="px-3 py-1 text-sm text-red-600 hover:text-red-700"
                          >
                            삭제
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
